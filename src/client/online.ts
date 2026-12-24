/**
 * Playing with friends on the Vercel site. The lobby has a Solo / With friends switch:
 * - Solo: your game, bot dogs, nothing online.
 * - With friends: a room code and link to send. Everyone connects to the room relay (a Vercel
 *   Function, api/room.ts); the room's host runs the game in their tab and the relay carries
 *   friends' input to it and its snapshots back (see relay.ts).
 * A friend who opened someone's code never takes the room: if its host isn't there yet they wait.
 * If the host leaves, a player who was already in the room takes it over and the rest follow.
 */
import type { Look, PrivateView, PublicView } from '../shared/protocol';
import type { LocalNet } from './local';
import type { SwitchNet } from './party';
import { RelayHost, RelayNet, RelaySocket, type RelayMsg } from './relay';
import { SAVE_FRESH_MS, saveFromView, type RoomSave } from '../server/resume';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Rooms this device has hosted: opening one of those again may take it back. */
function hosted(room: string, mark = false): boolean {
  try {
    if (mark) localStorage.setItem(`cbx-hosted-${room}`, '1');
    return localStorage.getItem(`cbx-hosted-${room}`) === '1';
  } catch {
    return mark;
  }
}
/** The friends' room you were last in (and whose it was), so opening the site again can offer to take you back. */
const LAST = 'cbx-last-room';
function lastRoom(): { room: string; host: string; at: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAST) ?? 'null');
    return v && typeof v.room === 'string' && Date.now() - v.at < 3 * 3600_000 ? v : null;
  } catch {
    return null;
  }
}
function rememberRoom(room: string, host: string): void {
  try {
    localStorage.setItem(LAST, JSON.stringify({ room, host, at: Date.now() }));
  } catch { /* no storage */ }
}
/** The host's save of its room, so its page coming back (after a crash, say) carries on the game. */
const saveKey = (room: string) => `cbx-save-${room}`;
function loadSave(room: string): RoomSave | null {
  try {
    const v = JSON.parse(localStorage.getItem(saveKey(room)) ?? 'null') as RoomSave | null;
    return v && v.v === 1 && Date.now() - v.at < SAVE_FRESH_MS ? v : null;
  } catch {
    return null;
  }
}
const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ23456789'[Math.floor(Math.random() * 28)]).join('');

export class Online {
  mode: 'solo' | 'friends';
  /** idle: solo. starting: reaching the relay. waiting: no host in the room yet. connecting: hello sent, no snapshot yet. */
  state: 'idle' | 'starting' | 'waiting' | 'connecting' | 'host' | 'guest' | 'offline' = 'idle';
  onChange: () => void = () => {};
  private sock: RelaySocket | null = null;
  private host: RelayHost | null = null;
  private guest: RelayNet | null = null;
  /** Opened someone else's code (and hasn't played in that room yet): may not take the room. */
  private joiner: boolean;
  /** False when the site has no Redis yet: then only players on the same server instance can meet. */
  private shared = true;
  private helloTimer = 0;
  private takeTimer = 0;
  /** The last game we saw as a guest in this room: if we end up hosting it, we carry on from here. */
  private lastView: { room: string; save: RoomSave } | null = null;

  constructor(private room: string, private me: string, private local: LocalNet, private net: SwitchNet, private look: () => Look) {
    this.mode = room ? 'friends' : 'solo';
    this.joiner = !!room && !hosted(room);
    // Hosting: save the game every couple of seconds (and as the page goes), so it survives the page.
    const save = () => {
      if (!this.host) return;
      try {
        const s = this.local.room.save();
        if (s) localStorage.setItem(saveKey(this.room), JSON.stringify(s));
        else localStorage.removeItem(saveKey(this.room));
      } catch { /* full or private: no save */ }
    };
    setInterval(save, 2000);
    addEventListener('pagehide', save);
    // As a guest: remember the last game we saw, in case we end up hosting it.
    setInterval(() => this.noteView(), 1000);
    // And watch the host: one whose page has crashed can leave its socket looking open, so no
    // goodbye ever comes. Silence that long means it's gone (it sends a snapshot 15 times a second).
    setInterval(() => this.watchHost(), 1000);
  }

  private connectingSince = 0;
  /** Each player waits a little differently, so two friends don't grab the room at the same moment. */
  private readonly patience = 9000 + Math.random() * 4000;

  private watchHost(): void {
    if (this.mode !== 'friends' || !this.sock) return;
    const now = performance.now();
    if (this.state !== 'connecting') this.connectingSince = 0;
    else if (!this.connectingSince) this.connectingSince = now;
    const silent = this.state === 'guest' && !!this.guest?.lastAt && now - this.guest.lastAt > this.patience;
    const unanswered = this.state === 'connecting' && now - this.connectingSince > this.patience + 1000;
    if (!silent && !unanswered) return;
    // Ask the relay again. A player who was in the room may take it over (and carry the game on);
    // the relay only hands it over once the old host has really gone quiet.
    this.noteView();
    this.connectingSince = 0;
    if (silent) this.net.onEvent({ kind: 'toast', text: "The host isn't answering. Finding the room a new host..." });
    this.dropGuest();
    this.set('waiting');
    this.sock.reconnect(this.joiner ? 'join' : 'take');
  }

  private noteView(): void {
    const g = this.guest;
    if (!g?.pub || !g.me) return;
    const save = saveFromView(g.pub, g.me.you, 'solo');
    this.lastView = save ? { room: this.room, save } : null;
  }

  /** Bot dogs always fill in when you play solo. */
  get forceBots(): boolean {
    return this.mode === 'solo' || this.state === 'offline';
  }

  async start(): Promise<void> {
    if (this.mode === 'friends') this.connect();
    else this.onChange();
  }

  private set(s: Online['state']): void {
    this.state = s;
    this.onChange();
  }

  private connect(): void {
    this.leaveRoom();
    this.set('starting');
    const sock = new RelaySocket(this.room, this.me, this.joiner ? 'join' : 'host');
    this.sock = sock;
    sock.onMessage = (m) => sock === this.sock && this.onRelay(m);
    sock.onDown = (tries) => {
      if (sock !== this.sock) return;
      // Can't reach the relay at all (the first connection never opened, several times over).
      if (tries >= 4 && this.state === 'starting') this.set('offline');
    };
  }

  private onRelay(m: RelayMsg): void {
    switch (m.t) {
      case 'info':
        this.shared = m.shared;
        return this.onChange();
      case 'role':
        if (m.role === 'host') return this.becomeHost();
        if (this.host) {
          // We were away long enough that someone else took the room: follow them.
          this.net.onEvent({ kind: 'toast', text: 'Someone took over the room while you were away. Joining them...' });
          this.dropHost();
        }
        return this.follow(m.host!);
      case 'nohost':
        return this.set('waiting');
      case 'hosted':
        if (!this.host) this.follow(m.id);
        return;
      case 'left':
        this.host?.handle(m);
        // A goodbye from the host's old connection (it has already reconnected) isn't the host leaving.
        if (this.guest && m.id === this.guest.hostId && !(m.cn && this.guest.hostConn && m.cn !== this.guest.hostConn)) this.hostGone();
        return;
      case 'msg':
        this.host?.handle(m);
        if (this.guest) {
          const was = this.guest.lastAt;
          this.guest.handle(m);
          if (!was && this.guest?.lastAt) this.joined();
        }
    }
  }

  private becomeHost(): void {
    this.noteView();
    this.dropGuest();
    this.joiner = false;
    hosted(this.room, true);
    if (!this.host && this.sock) {
      // A game was going in this room (ours, before this page restarted; or the host's, who has
      // gone): carry it on rather than starting everyone over in the lobby.
      const mine = loadSave(this.room);
      const seen = this.lastView?.room === this.room && Date.now() - this.lastView.save.at < 90_000 ? this.lastView.save : null;
      const pick = [mine, seen].filter((s): s is RoomSave => !!s).sort((a, b) => b.at - a.at)[0];
      if (pick && this.local.room.phase === 'lobby') {
        this.local.resume(pick);
        this.net.onEvent({ kind: 'toast', text: 'Picking the game up where it left off...' });
      }
      this.lastView = null;
      this.host = new RelayHost(this.sock, this.local, () => this.onChange());
    }
    this.set('host');
  }

  /** Say hello to the room's host, and keep saying it until its first snapshot arrives. */
  private follow(hostId: string): void {
    clearTimeout(this.takeTimer);
    if (!this.sock) return;
    if (this.guest?.hostId !== hostId) {
      const playing = !!this.guest?.lastAt;
      this.guest = new RelayNet(this.sock, hostId, this.me, this.look);
      if (playing) this.net.use(this.guest);
    }
    if (!this.guest.lastAt) this.set('connecting');
    const g = this.guest;
    // Always say hello (after a reconnect the host may have let our seat go: same token, same seat),
    // then keep saying it until the first snapshot arrives.
    const again = () => {
      if (this.guest !== g || g.lastAt) return;
      g.hello();
      this.helloTimer = window.setTimeout(again, 2000);
    };
    clearTimeout(this.helloTimer);
    g.hello();
    this.helloTimer = window.setTimeout(again, 2000);
  }

  private joined(): void {
    if (!this.guest) return;
    this.joiner = false;
    rememberRoom(this.room, '');
    this.local.paused = true;
    this.net.use(this.guest);
    this.set('guest');
  }

  /** The host left: wait for a new one; a player who was in the room steps up if nobody does. */
  private hostGone(): void {
    this.dropGuest();
    this.net.onEvent({ kind: 'toast', text: 'The host left. Finding the room a new host...' });
    this.set('waiting');
    if (this.joiner) return;
    clearTimeout(this.takeTimer);
    // Give a host who's only reconnecting time to come back first: a phone whose connection was
    // cut without it hearing (seen live) only notices by its 10 s heartbeat.
    this.takeTimer = window.setTimeout(() => {
      if (this.state === 'waiting' && this.mode === 'friends') this.sock?.reconnect('take');
    }, 13000 + Math.random() * 3000);
  }

  private dropGuest(): void {
    clearTimeout(this.helloTimer);
    if (!this.guest) return;
    this.guest = null;
    this.local.paused = false;
    this.net.use(this.local);
  }

  private dropHost(): void {
    this.host?.close();
    this.host = null;
  }

  private leaveRoom(): void {
    clearTimeout(this.takeTimer);
    this.dropHost();
    this.dropGuest();
    this.sock?.close();
    this.sock = null;
  }

  private setUrl(): void {
    const url = new URL(location.href);
    if (this.mode === 'friends') url.searchParams.set('room', this.room);
    else url.searchParams.delete('room');
    try {
      history.replaceState(null, '', url);
    } catch { /* sandboxed frame */ }
  }

  /** The lobby switch. */
  setMode(m: 'solo' | 'friends'): void {
    if (m === this.mode) return;
    this.mode = m;
    if (m === 'solo') {
      this.leaveRoom();
      this.set('idle');
    } else {
      if (!this.room) [this.room, this.joiner] = [newCode(), false];
      this.connect();
    }
    this.setUrl();
  }

  join(v: string): void {
    this.setMode(v === 'solo' ? 'solo' : 'friends');
  }

  /** A fresh room with a new code. */
  newRoom(): void {
    [this.room, this.mode, this.joiner] = [newCode(), 'friends', false];
    this.setUrl();
    this.connect();
  }

  /** Join a friend's room by its code (typed in the lobby). */
  joinCode(raw: string): void {
    const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (code.length < 3 || code === this.room) return;
    [this.room, this.mode, this.joiner] = [code, 'friends', !hosted(code)];
    this.setUrl();
    this.connect();
  }

  /** Opened the site afresh (no room in the link) not long after playing with friends: offer the way back. */
  rejoinOffer(): string | null {
    const last = lastRoom();
    if (this.mode !== 'solo' || !last || last.room === this.room) return null;
    return last.host ? `Back to ${last.host}'s game?` : 'Back to your game with friends?';
  }

  dismissRejoin(): void {
    try {
      localStorage.removeItem(LAST);
    } catch { /* no storage */ }
    this.onChange();
  }

  /** Back to the friends' room you were last in. */
  rejoin(): void {
    const last = lastRoom();
    if (last) this.joinCode(last.room);
  }

  /** Host the room you're waiting on (its host never came). */
  hostRoom(): void {
    this.joiner = false;
    this.sock?.reconnect('take');
  }

  retry(): void {
    this.connect();
  }

  share(): void {
    const url = this.link();
    const nav = navigator as Navigator & { share?: (d: { url: string; title: string }) => Promise<void> };
    if (nav.share) void nav.share({ url, title: 'Come Bye! Join my pack' }).catch(() => {});
    else void navigator.clipboard?.writeText(url).then(() => this.net.onEvent({ kind: 'toast', text: 'Invite link copied' })).catch(() => {});
  }

  /**
   * The invite: the address this game is on (comebye.online, say), except on a deployment's own
   * Vercel URL, which asks friends to sign in to Vercel: then the site's public domain.
   */
  private link(): string {
    const site = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const privateHosts = String(import.meta.env.VITE_PRIVATE_HOSTS ?? '').split(',').filter(Boolean);
    if (site && privateHosts.includes(location.host)) {
      // A test version opened with its share link (`?pass=`): friends need that pass too, and must
      // land on this version, not the live site (which may be a different game).
      const pass = new URLSearchParams(location.search).get('pass');
      if (pass) return `${location.origin}/?_vercel_share=${encodeURIComponent(pass)}&pass=${encodeURIComponent(pass)}&room=${this.room}`;
      return `https://${site}/?room=${this.room}`;
    }
    return `${location.origin}${location.pathname}?room=${this.room}`;
  }

  get friends(): number {
    return this.host?.guests.size ?? 0;
  }

  key(): string {
    return JSON.stringify([this.mode, this.state, this.friends, this.room, this.shared]);
  }

  status(): { code: string; state: string } {
    return { code: this.mode === 'friends' && this.state === 'host' ? this.room : '', state: this.state };
  }

  /** The Friends sheet, under the pictures of who's in. */
  html(pub?: PublicView): string {
    const code = (label: string) => `<div class="join-code"><input id="code-input" maxlength="12" placeholder="${label}" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="chip" data-act="joincode">Join</button></div>`;
    const alone = '<button class="link" data-act="join" data-v="solo">Go back to playing on my own</button>';
    if (this.mode === 'solo') {
      // Just been in a friend's game (and come back after a crash, say): offer the way back in.
      const last = lastRoom();
      const back = last && last.room !== this.room ? `<button class="big alt rejoin" data-act="rejoin">Rejoin ${last.host ? `${esc(last.host)}'s game` : 'your friends'}</button>` : '';
      return `<div class="friends"><p>Play with up to seven friends. Send them a link, they turn up here with their dogs, and whatever you start, you all play together.</p>${back}<button class="big" data-act="join" data-v="friends">Invite friends</button><h3>Got a code from a friend?</h3>${code("Friend's code")}</div>`;
    }
    const hostName = pub?.dogs.find((d) => d.id === pub.hostId)?.look.name ?? 'the host';
    let body = '';
    switch (this.state) {
      case 'idle':
      case 'starting':
        body = '<p class="quiet">Opening the room...</p>';
        break;
      case 'waiting':
        body = `<p>Waiting for room <b>${esc(this.room)}</b>'s host. Their game needs to be open (on a phone, on screen). You'll go in as soon as it is.</p><div class="games"><button class="chip" data-act="hostroom">Host this room myself</button></div>${alone}`;
        break;
      case 'connecting':
        body = '<p class="quiet">Joining your friend\'s pack...</p>';
        break;
      case 'offline':
        body = '<p>Couldn\'t reach the game\'s room server. Check your connection and try again.</p><div class="games"><button class="chip" data-act="retry">Try again</button><button class="chip" data-act="join" data-v="solo">Play solo</button></div>';
        break;
      case 'host':
        if (this.friends) rememberRoom(this.room, '');
        body = `<div class="ticket"><span>Room code</span><b>${esc(this.room)}</b></div><button class="big" data-act="share">${'share' in navigator ? 'Send the invite link' : 'Copy the invite link'}</button>
          <p class="quiet">${this.friends ? 'You start things, and everyone here comes along.' : 'Friends open the link, or type the code, and show up here.'} Keep your game open: it runs the room.</p>
          ${this.friends ? '' : `<h3>Joining a friend instead?</h3>${code("Friend's code")}`}<div class="games"><button class="link" data-act="newroom">New code</button>${alone}</div>`;
        break;
      case 'guest':
        if (hostName !== 'the host') rememberRoom(this.room, hostName);
        body = `<p><b>You're in ${esc(hostName)}'s pack.</b> ${esc(hostName)} picks what you play and starts it, and you all go in together.</p><div class="ticket"><span>Room code, if someone else wants in</span><b>${esc(this.room)}</b></div><div class="games"><button class="chip" data-act="newroom">Leave and start my own pack</button></div>${alone}`;
        break;
    }
    const warn = this.shared ? '' : '<p class="quiet">Heads up: online play isn\'t fully set up on this site yet (it needs Redis in the Vercel project), so friends may not always find each other.</p>';
    return `<div class="friends">${body}${warn}</div>`;
  }
}
