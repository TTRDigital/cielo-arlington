import { NextStudio } from "next-sanity/studio";
import config from "../../../sanity.config";
import { projectConfigured } from "../../../sanity/env";

export const dynamic = "force-static";

export { metadata, viewport } from "next-sanity/studio";

export default function StudioPage() {
  if (!projectConfigured) {
    return (
      <main style={{ font: "16px/1.5 system-ui, sans-serif", maxWidth: 560, margin: "15vh auto", padding: 24 }}>
        <h1 style={{ fontSize: 22 }}>The editor is not connected yet</h1>
        <p>Pin the Sanity project ID in sanity/env.ts and run the seed (see README). Until then the site shows its built-in copy of the content.</p>
      </main>
    );
  }
  return <NextStudio config={config} />;
}
