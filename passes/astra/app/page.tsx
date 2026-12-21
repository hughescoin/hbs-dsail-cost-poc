import Market from "./market";

function Steamer() {
  return (
    <svg
      viewBox="0 0 260 160"
      aria-hidden="true"
      className="steamer"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      <defs>
        <g id="gyoza" fill="#fff9ed">
          <path d="M-38 10Q-33 -9 -21 -10Q-14 -21 -4 -16Q5 -23 12 -15Q25 -14 27 -5L38 9Q6 26 -38 10Z" />
          <path d="M-33 5Q1 -21 31 5M-21 -10l6 7M-4 -16l1 8M12 -15l-3 9M27 -5l-7 4" />
        </g>
      </defs>
      <ellipse cx="133" cy="131" rx="99" ry="17" fill="#e1c8a3" stroke="none" />
      <path d="M33 71L39 117C45 151 211 151 218 117L225 71" fill="#ffb564" />
      <ellipse cx="129" cy="71" rx="96" ry="35" fill="#ffd696" />
      <ellipse cx="129" cy="71" rx="85" ry="27" fill="#b6542c" />
      <use href="#gyoza" transform="translate(94 56) rotate(-12) scale(.88)" />
      <use href="#gyoza" transform="translate(162 56) rotate(10) scale(.89)" />
      <use href="#gyoza" transform="translate(127 78) rotate(-3)" />
      <path d="M36 93C49 134 210 134 222 93M81 119l2 19m6-17 2 18m88-20-2 18" />
      <path
        stroke="#c43d20"
        d="M86 27c-9-9 9-12 2-21m36 25c-13-13 11-14 1-27m36 22c-9-7 6-10 2-19"
      />
    </svg>
  );
}
export default function Home() {
  return (
    <main>
      <header>
        <strong>
          Fold<span>.</span>
        </strong>
        <span className="label">Dumpling market simulator</span>
        <a href="#rules">Market rules ↓</a>
      </header>
      <section className="intro">
        <div>
          <h1>What’s a box worth?</h1>
          <p>
            Set the strategy for Fold, a pan-fried dumpling stall. See what
            shoppers pay, when they switch to Steam, and how much profit you
            keep.
          </p>
        </div>
        <Steamer />
      </section>
      <Market />
      <section id="rules">
        <h2>Market rules</h2>
        <div className="rules">
          <p>
            <b>01 / Prep</b>Each stall pays $6 rent and $3 per box prepared.
            Leftovers expire. Fold can cook extra boxes for $5 each. Steam
            closes at sellout.
          </p>
          <p>
            <b>02 / Bargain</b>Regulars ($10), deal hunters ($7), browsers
            ($8.50) and commuters ($12) can buy one box, haggle for five rounds,
            switch stalls or walk.
          </p>
          <p>
            <b>03 / Learn</b>Both planners see yesterday’s results before
            choosing today’s prices and stock. Change one brief between runs to
            test its effect.
          </p>
        </div>
      </section>
    </main>
  );
}
