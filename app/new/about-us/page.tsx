import { Film, FlipCard, Reveal, Reviews } from "../_components/client";
import { Closing, Eyebrow, Head, PageHero, Pic, ReserveButton } from "../_components/ui";
import { site } from "../_content";

export const metadata = { title: "About Us", description: "Cielo is where high-end dining, immersive atmosphere and sophisticated nightlife come together in the heart of Clarendon, Arlington." };

const values = [
  { n: "I", front: "Connection over chaos", back: "We’ve created a space for those who value connection over chaos, and who seek atmosphere, artistry, and experience in equal measure." },
  { n: "II", front: "Come for the cuisine", back: "An upscale Latin restaurant and supper club in the heart of Arlington, inspired by the rich flavors, rhythms, and traditions of Latin America." },
  { n: "III", front: "Stay for the atmosphere", back: "As the evening unfolds, Cielo transforms from an intimate dining destination into a vibrant social experience—blurring the line between dinner and nightlife." },
];

export default function About() {
  return (
    <>
      <PageHero label="About Cielo" title="A Vision To Redefine" em="Arlington Nightlife" img="about-hero" alt="Dining room booths beside the cloud video wall">
        <ReserveButton />
      </PageHero>

      <section className="sec">
        <div className="wrap two">
          <Reveal className="prose">
            <Eyebrow>Who we are</Eyebrow>
            <p className="big">Cielo is where high-end dining, immersive atmosphere, and sophisticated nightlife come together—right in the heart of Clarendon.</p>
            <p>Just steps from the Clarendon Metro at 1137 N. Highland Street, Cielo offers a bold new take on the modern restaurant and lounge experience people have come to expect in Arlington.</p>
          </Reveal>
          <Reveal className="shot" delay={120}>
            <Pic name="about-mural" alt="Hallway with a floral mural and neon light" />
          </Reveal>
        </div>
      </section>

      <section className="sec bg-wine">
        <div className="wrap">
          <Reveal>
            <p className="quote">
              Cielo is where temptation and <em>elegance</em> collide.
            </p>
          </Reveal>
          <div className="two" style={{ marginTop: "clamp(40px,6vw,80px)" }}>
            <Reveal className="prose">
              <p>An upscale Latin restaurant and supper club in the heart of Arlington, Cielo offers a dining experience inspired by the rich flavors, rhythms, and traditions of Latin America. Here, handcrafted cocktails flow, music sets the mood, and every dish is designed to leave a lasting impression.</p>
              <p>As the evening unfolds, Cielo transforms from an intimate dining destination into a vibrant social experience—blurring the line between dinner and nightlife. Come for the cuisine. Stay for the atmosphere.</p>
              <p className="big">Leave your halo at the door.</p>
            </Reveal>
            <Reveal className="frame" delay={120}>
              <Film src="/new/video/night.mp4" poster="/new/video/night.jpg" />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <Head center label="What we stand for" title="Three things we" em="believe" text="Turn each card over." />
          <div className="values">
            {values.map((v, i) => (
              <Reveal key={v.n} delay={i * 90}>
                <FlipCard
                  label={v.front}
                  front={
                    <div className="vf">
                      <small>{v.n}</small>
                      <h3>{v.front}</h3>
                    </div>
                  }
                  back={
                    <>
                      <h3>{v.front}</h3>
                      <p>{v.back}</p>
                    </>
                  }
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="sec bg-2">
        <div className="wrap two">
          <Reveal className="prose">
            <Eyebrow>By night</Eyebrow>
            <h2 className="title">
              By night, Cielo <em>transforms</em>
            </h2>
            <p>High-resolution LED walls and an elite sound system—on par with world-renowned venues like E11EVEN Miami—create a captivating backdrop for music, cocktails, and connection. Top-tier DJs and a curated ambiance set the tone for a more luxurious night out.</p>
          </Reveal>
          <Reveal className="prose" delay={120}>
            <div className="shot" style={{ borderRadius: 28, overflow: "hidden", border: "1px solid var(--line)", maxWidth: 420 }}>
              <Pic name="about-michael" alt="Michael Sina, founder of Cielo" />
            </div>
            <Eyebrow>Founder</Eyebrow>
            <h3 className="title" style={{ fontSize: "clamp(30px,3.4vw,46px)" }}>Michael Sina</h3>
            <p>Founded by industry veteran Michael Sina, Cielo was designed with intention: to offer a sophisticated, upscale alternative to Arlington’s typical bar scene. We’ve created a space for those who value connection over chaos, and who seek atmosphere, artistry, and experience in equal measure.</p>
          </Reveal>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <Head center label="Google reviews" title="See why Arlington" em="loves Cielo" />
          <Reviews appId={site.reviewsApp} />
        </div>
      </section>
      <Closing />
    </>
  );
}
