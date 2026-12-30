import type { CSSProperties, ReactNode } from "react";
import { DealtRow } from "./dealt-row";
import { Face, Person, Pic } from "./pic";

function Strip({ covers, per }: { covers: string[]; per: number }) {
  return (
    <div className="strip" style={{ "--per": per } as CSSProperties}>
      {covers.map((name) => (
        <span key={name}>
          <Pic name={`${name}.webp`} sizes="80px" />
        </span>
      ))}
    </div>
  );
}

const people: { id: string; what: string; who: string; page: ReactNode }[] = [
  {
    id: "thandi",
    what: "Fitness",
    who: "Thandi, strength coach",
    page: (
      <>
        <p className="name">
          Thandi
          <br />
          Mokoena
        </p>
        <p className="since">Weeks since the knee surgery</p>
        <p className="count">31</p>
        <Person n={1} className="body" />
      </>
    ),
  },
  {
    id: "rui",
    what: "Film",
    who: "Rui, video editor",
    page: (
      <>
        <div className="still">
          <Pic name="dunes.jpg" sizes="270px" className="object-[78%_50%]" />
          <span className="play" />
        </div>
        <div className="text">
          <div>
            <p className="name">Rui Tavares</p>
            <p className="soft">Edits films in Porto</p>
          </div>
          <div>
            <p className="above">Same shot, new grade</p>
            <Strip covers={["r2", "r3", "r5", "r6", "r7"]} per={5} />
          </div>
        </div>
      </>
    ),
  },
  {
    id: "jonas",
    what: "Software",
    who: "Jonas, developer",
    page: (
      <>
        <div>
          <Face n={2} />
          <p className="name">Jonas Weber</p>
          <p className="soft">Small tools, mostly Rust</p>
        </div>
        <div>
          <p>Rust, a day at a time</p>
          <p className="soft above">61 episodes</p>
          <Strip covers={["c1", "c2", "c3", "c4", "c5", "c7"]} per={3} />
        </div>
        <ul>
          <li>
            tinyqueue <span>crate</span>
          </li>
          <li>
            GitHub <span>jweber</span>
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "kestrel",
    what: "Gaming",
    who: "kestrel, plays most nights",
    page: (
      <>
        <Person n={3} className="body" />
        <div className="text">
          <p className="name">kestrel</p>
          <p className="soft above">One agent, all year</p>
          <Strip covers={["v1", "v2", "v3", "v4"]} per={4} />
        </div>
      </>
    ),
  },
  {
    id: "aoife",
    what: "Everything else",
    who: "Aoife, no plan at all",
    page: (
      <>
        <div className="arch">
          <Pic name="swim.jpg" sizes="230px" />
        </div>
        <div>
          <p className="name">Aoife Byrne</p>
          <p className="soft">Reads, swims, and walks a dog called Biscuit.</p>
        </div>
        <div>
          <p className="above">A swim every month</p>
          <Strip covers={["s1", "s3", "s4", "s6", "s2"]} per={5} />
        </div>
        <ul>
          <li>Books I finished</li>
          <li>Say hello</li>
        </ul>
      </>
    ),
  },
  {
    id: "kavya",
    what: "Design",
    who: "Kavya, packaging designer",
    page: (
      <>
        <div>
          <Face n={0} />
          <p className="name">Kavya Menon</p>
          <p className="soft">Packaging, and one running habit.</p>
        </div>
        <div className="shelf">
          <p>Tea tins</p>
          <span>
            <Pic name="tins.svg" sizes="360px" className="object-contain" />
          </span>
        </div>
      </>
    ),
  },
];

export function People() {
  return (
    <section className="part">
      <h2>Six people, six different pages</h2>
      <p className="lead">Samples we made, to show how different one page can be from the next.</p>
      <DealtRow label="Sample pages">
        {people.map((person, index) => (
          <div key={person.id} className="seat" style={{ "--i": index } as CSSProperties}>
            <figure>
              <div className={`sample ${person.id}`} aria-hidden>
                {person.page}
              </div>
              <figcaption>
                <b>{person.what}</b>
                <br />
                {person.who}
              </figcaption>
            </figure>
          </div>
        ))}
      </DealtRow>
    </section>
  );
}
