import Logo from './components/Logo';
import type { BroadcastPayload } from '../shared/types';
import { settingsSummary } from './admin/Setup';

/** Instructions for whoever is running the game. README.md covers the same ground; keep them in step. */
export default function HowTo({ data }: { data: BroadcastPayload }) {
  return (
    <main className="howto">
      <header className="admin-header">
        <Logo />
        <h1>How to run the exchange</h1>
        <a className="button" href="/admin">Back to the game</a>
      </header>

      <nav aria-label="On this page">
        <a href="#rules">Rules</a>
        <a href="#setup">Set up</a>
        <a href="#play">Play</a>
        <a href="#fix">Fix a mistake</a>
        <a href="#tv">Put it on the TV</a>
        <a href="#trouble">Trouble</a>
      </nav>

      <section id="rules">
        <h2>Rules</h2>
        <p>Everyone brings one wrapped gift. Players take turns in the order on the setup list, which <strong>Shuffle the order</strong> makes random. On your turn, do one of two things:</p>
        <ul>
          <li><strong>Open</strong> a wrapped gift. Your turn is over.</li>
          <li><strong>Steal</strong> an opened gift. The person you took it from now opens or steals.</li>
        </ul>
        <p>A turn includes the whole chain of steals. It ends only when somebody opens a gift.</p>
        <p>Rules for this game:</p>
        <ul>{settingsSummary(data.event.settings).map((line) => <li key={line}>{line}</li>)}</ul>
        {data.event.settings.finalRound === 'once' && (
          <p>In the redemption round, the first player may swap their gift for another one that isn't locked, or keep it. Either choice ends the game.</p>
        )}
        {data.event.settings.finalRound === 'chain' && (
          <p>In the redemption round, the first player may swap or keep. After a swap, whoever received their old gift chooses the same way, until someone keeps or has nothing they can take. Locked gifts stay where they are: whoever holds one is safe and can't swap.</p>
        )}
      </section>

      <section id="setup">
        <h2>Set up</h2>
        <ol>
          <li>Enter the event name and pick a theme.</li>
          <li>The game starts with six categories. Add more from <strong>More categories…</strong>, here or while opening a gift.</li>
          <li>Check the rules. They can't change once the game starts.</li>
          <li>Type how many players there are, tap <strong>Create players</strong>, then fill in the names.</li>
          <li>Tap <strong>Shuffle the order</strong> until you're happy with it, then <strong>Start game</strong>.</li>
        </ol>
        <p>Put the wrapped gifts out on a table. Whoever opens one picks any of them. The boxes on the screen are only a count of what is left.</p>
      </section>

      <section id="play">
        <h2>Play</h2>
        <ul>
          <li><strong>To open:</strong> tap the gift's number, type what it is, pick a category and tap <strong>Save</strong>.</li>
          <li><strong>To steal:</strong> tap the gift and confirm. Greyed-out gifts say why they can't be taken.</li>
          <li><strong>Redemption:</strong> tap a gift to swap for it, or tap <strong>Keep my gift</strong>.</li>
        </ul>
        <p>When the game ends, the screen shows the top 3 for most stolen gift, top thief and most robbed, plus who went home with what.</p>
      </section>

      <section id="fix">
        <h2>Fix a mistake</h2>
        <p><strong>Whoops</strong> takes back the last move. Press it again to go further back.</p>
        <p>The <strong>⋯</strong> menu on the game screen can also:</p>
        <ul>
          <li>Edit a gift's name or category, or rename a player.</li>
          <li>Change the theme.</li>
          <li>Skip a player who has stepped out. They move to the end. This only works before their turn.</li>
          <li>End the game early.</li>
          <li>Reset everything. You have to type RESET, and it can't be undone.</li>
        </ul>
      </section>

      <section id="tv">
        <h2>Put it on the TV</h2>
        <h3>MacBook with an HDMI cable (most reliable)</h3>
        <ol>
          <li>Plug in. Some MacBooks need a USB-C to HDMI adapter.</li>
          <li>In System Settings, then Displays, set the TV to extend the screen, not mirror it.</li>
          <li>Tap <strong>⋯</strong>, then <strong>Screens</strong>, then <strong>Open the display in a new window</strong>. Drag it to the TV and press Control, Command and F.</li>
        </ol>
        <h3>Apple TV</h3>
        <p>On the Mac, open Control Center, then Screen Mirroring, and pick the Apple TV as an extended display. Then follow step 3 above.</p>
        <h3>Smart TV browser</h3>
        <p>On the same Wi-Fi, type the Display address shown when the app started. Some TV browsers are too old to work, so test it first.</p>
        <ul>
          <li><strong>Smart TV, tablet or phone:</strong> on the admin page, tap <strong>⋯</strong>, then <strong>Screens</strong>, and scan the code, or type the address shown under the code.</li>
          <li>For sound, click the speaker button at the top right of the display once. Browsers keep pages silent until you do.</li>
        </ul>
        <p>Cut-off edges? Set the TV's picture size to Screen Fit or Just Scan.</p>
      </section>

      <section id="trouble">
        <h2>Trouble</h2>
        <ul>
          <li><strong>A phone or TV can't connect:</strong> put it on the same network as the laptop and use the address shown at start-up, not "localhost". Allow incoming connections if the Mac asks. Guest Wi-Fi often blocks this; a phone hotspot works.</li>
          <li><strong>"Reconnecting" stays on screen:</strong> check the laptop is awake and the app is still running.</li>
          <li><strong>The app stopped:</strong> run <code>npm start</code> again. Every move is saved.</li>
          <li><strong>Blank screen after an update:</strong> reload the page.</li>
          <li><strong>Keep the Mac awake:</strong> start with <code>caffeinate -dis npm start</code>, plugged in with the lid open.</li>
        </ul>
      </section>
    </main>
  );
}
