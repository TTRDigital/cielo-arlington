import { Arrow, FlipCard, Reveal, Stepper } from "../_components/client";
import { Closing, Head, PageHero, Pic, ReserveButton } from "../_components/ui";
import { menus } from "../_content";

export const metadata = { title: "Menus", description: "Dinner, cocktails, brunch, dessert, happy hour and late night menus at Cielo Supper Club in Arlington, VA." };

export default function MenuPage() {
  return (
    <>
      <PageHero label="Menus" title="A passage through" em="Heaven & Hell" text="Our menu is a fusion of American and Spanish flavors. A little heavenly, a little sinful—every bite tells both stories." img="menu-hero" alt="Yucca pavé with caviar on a black plate">
        <a className="btn btn-gold" href="#menus">
          Choose a menu <Arrow />
        </a>
        <ReserveButton className="btn btn-line" />
      </PageHero>

      <section className="sec" id="menus">
        <div className="wrap">
          <Head center label="Five menus" title="Pick your" em="temptation" text="Turn a card over to see what is on each menu, then open it." />
          <div className="cards cards-5">
            {menus.map((m, i) => (
              <Reveal key={m.key} delay={i * 80}>
                <FlipCard
                  label={m.name}
                  front={
                    <>
                      <Pic name={m.img} alt={m.alt} sizes="(max-width: 620px) 100vw, (max-width: 1100px) 33vw, 20vw" />
                      <span className="flip-n">{String(i + 1).padStart(2, "0")}</span>
                      <div className="flip-cap">
                        <small>{m.line}</small>
                        <h3>{m.name}</h3>
                      </div>
                    </>
                  }
                  back={
                    <>
                      <h3>{m.name}</h3>
                      <ul>
                        {m.points.map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                      <a className="tlink" href={m.pdf} target="_blank" rel="noopener">
                        Open menu <Arrow />
                      </a>
                    </>
                  }
                />
              </Reveal>
            ))}
          </div>
          <p className="hint">Hover or tap a card to turn it over</p>
        </div>
      </section>

      <section className="sec bg-2">
        <div className="wrap">
          <Head label="The dinner menu" title="Three" em="chapters" text="Dinner is written as a journey. Each chapter has its own part of the menu." />
          <Stepper
            steps={[
              { kicker: "Appetizers", title: "The Threshold", text: "Homemade Pão de Queijo, Braised Lamb Tacos, Traditional Ceviche, Hamachi Crudo, Tiger Prawns, Blue Masa Arepa and Yucca Pavé & Caviar, with the Ensalada course alongside.", img: <Pic name="st-threshold" alt="Ceviche being finished at the table" />, cta: { label: "Open the dinner menu", href: menus[0].pdf } },
              { kicker: "Entrées", title: "The Passage", text: "Pan-Seared Salmon, Venezuelan Braised Short Rib, Chilean Sea Bass, Braised Lamb Shank, Skirt Steak, Spaghetti Verde, Branzino and the Cielo Burger.", img: <Pic name="st-passage" alt="Whole branzino dressed with herbs" /> },
              { kicker: "60 days dry aged", title: "Dry-Aged Selection", text: "Tableside Tomahawk, Dry-Aged Ribeye and New York Strip. All dry-aged steaks include kiwi chimichurri and your choice of one signature side.", img: <Pic name="st-dryaged" alt="Dry-aged tomahawk steak with sauces" /> },
            ]}
          />
        </div>
      </section>

      <section className="sec bg-cream">
        <div className="wrap">
          <Head label="Every menu" title="Open a" em="menu" />
          <div className="menu-list">
            {menus.map((m, i) => (
              <Reveal key={m.key} className="menu-row">
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{m.name}</h3>
                  <p>{m.line}</p>
                </div>
                <a className="tlink" href={m.pdf} target="_blank" rel="noopener" aria-label={`Open the ${m.name} menu (PDF)`}>
                  View PDF <Arrow />
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <Closing />
    </>
  );
}
