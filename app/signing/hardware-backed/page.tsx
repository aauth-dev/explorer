import Link from "next/link";
import { ArrowRight, ExternalLink, Radio, Shield, Cpu, RefreshCw } from "lucide-react";

export default function HardwareBackedPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-10 space-y-12">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
            Message Signing · Bootstrap only
          </p>
        </div>
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Hardware Keys</h1>
          <code className="text-sm font-mono text-blue-700 dark:text-blue-300 bg-blue-500/10 rounded px-2 py-0.5">
            sig=jkt-jwt
          </code>
        </div>
        <p className="text-muted-foreground max-w-3xl leading-relaxed">
          A durable key in hardware signs a short JWT that names a fresh ephemeral key. The
          ephemeral key signs the HTTP request; the JWT proves the durable key authorized it. AAuth
          uses this in one place: when an agent refreshes its agent token at its agent provider.
        </p>
      </div>

      {/* Where it is used */}
      <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-amber-700 dark:text-amber-400" />
          <h2 className="text-sm font-semibold">Not a scheme for AAuth requests</h2>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          AAuth requires an agent to sign every request to a resource, person server or access
          server with <code className="text-[11px] bg-muted rounded px-1">sig=jwt</code>, presenting
          an agent, person or auth token. A resource never sees{" "}
          <code className="text-[11px] bg-muted rounded px-1">sig=jkt-jwt</code>. The scheme
          appears only between an agent and its own agent provider, in the refresh ceremony that{" "}
          <em>AAuth Bootstrap</em> describes. Bootstrap is informational guidance, so an agent
          provider is free to refresh tokens another way.
        </p>
      </section>

      {/* Why two keys */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-semibold">Why two keys?</h2>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          A key in the Secure Enclave, StrongBox or a TPM cannot be exported, but signing with it
          can be slow and can ask the user for a biometric or PIN. A key in software is fast but
          easier to steal. The two-key pattern uses each for what it is good at.
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          The <strong className="text-foreground">durable key</strong>{" "}lives for the whole install
          and is the agent provider&apos;s enrollment anchor. It signs only at refresh, once per
          agent-token lifetime. The <strong className="text-foreground">ephemeral key</strong>{" "}is
          new at every refresh. Its public part goes in the agent token&apos;s{" "}
          <code className="text-[11px] bg-muted rounded px-1">cnf.jwk</code>, and it signs every
          AAuth request until the next refresh. A stolen ephemeral key is good for one agent-token
          lifetime at most.
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Recipients cannot tell the difference: they verify the HTTP signature against{" "}
          <code className="text-[11px] bg-muted rounded px-1">cnf.jwk</code> whichever pattern the
          agent provider chose.
        </p>
      </section>

      {/* How it works */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          The refresh, step by step
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            {
              step: "1",
              title: "New ephemeral key",
              body: "With fewer than five minutes left on its agent token, the agent generates a fresh key pair in software.",
            },
            {
              step: "2",
              title: "Naming JWT",
              body: "The durable key signs a JWT whose cnf.jwk is the new ephemeral public key, with a jti and a short exp.",
            },
            {
              step: "3",
              title: "Signed refresh",
              body: "The ephemeral key signs POST /refresh; Signature-Key carries the naming JWT as sig=jkt-jwt.",
            },
            {
              step: "4",
              title: "New agent token",
              body: "The agent provider finds the enrollment by the durable key's thumbprint and issues a token with the same sub, bound to the ephemeral key.",
            },
          ].map((s) => (
            <div key={s.step} className="rounded-xl border border-border bg-card p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-500/20 text-[10px] font-mono text-blue-700 dark:text-blue-300">
                  {s.step}
                </span>
                <p className="text-xs font-semibold text-foreground">{s.title}</p>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* On the wire */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          On the wire
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">
              Refresh request to the agent provider
            </p>
            <pre className="rounded bg-muted/50 p-3 text-[10px] font-mono text-muted-foreground overflow-x-auto leading-relaxed">
{`POST /refresh HTTP/1.1
Host: agent.example
Content-Type: application/json
Content-Digest: sha-256=:RBNvo1WzZ4oRRq0W9+hknpT7T8If536DEMBg9hyq/4o=:
Signature-Input: sig=("@method" "@authority" "@path"
    "content-type" "content-digest"
    "signature-key");created=1700086400
Signature: sig=:<ephemeral-key signature>:
Signature-Key: sig=jkt-jwt;jwt="eyJ0eXAiOiJqa3QtczI1Nitq…"

{}`}
            </pre>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">
              Naming JWT (inside <code className="text-[10px]">jwt=</code>)
            </p>
            <pre className="rounded bg-muted/50 p-3 text-[10px] font-mono text-muted-foreground overflow-x-auto leading-relaxed">
{`// header: the durable key, no kid
{
  "typ": "jkt-s256+jwt",
  "alg": "ES256",
  "jwk": { "kty": "EC", "crv": "P-256",
           "x": "RrchO0-cIpopgXC5…", "y": "mT8J4Cet5Y1IN3xI…",
           "alg": "ES256" }
}

// payload
{
  "iss": "urn:openid:sk:jkt:sha-256:9DrCR7n70ZyinJIzyFlUNr1uigXBh1uk90eIezxAWVI",
  "iat": 1700086400,
  "exp": 1700086700,
  "jti": "jkt-a92c4e07-refresh",
  "cnf": { "jwk": { "kty": "OKP", "crv": "Ed25519",
                    "x": "DHr9BGD5W_xslsUh…", "alg": "Ed25519" } }
}`}
            </pre>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          The agent provider checks <code className="text-[10px]">typ</code>, computes the
          thumbprint of the header <code className="text-[10px]">jwk</code> and requires{" "}
          <code className="text-[10px]">iss</code> to be its thumbprint URI, verifies the JWT with
          that key, checks <code className="text-[10px]">exp</code>, then verifies the HTTP
          signature with <code className="text-[10px]">cnf.jwk</code>. It refuses a naming JWT
          whose <code className="text-[10px]">jti</code> it has already accepted, so each refresh
          takes a new durable-key signature.
        </p>
      </section>

      {/* Platforms */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Where the durable key lives
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-semibold">Mobile and desktop</p>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Secure Enclave on iOS, StrongBox or the Android Keystore, a TPM or the macOS
              Keychain. The agent provider often checks App Attest or Play Integrity at enrollment
              and does not re-attest on every refresh: the durable-key signature already proves the
              same key is asking.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 space-y-2">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-semibold">Web apps and self-hosted agents</p>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              In a browser, both keys are non-extractable WebCrypto keys; the two-key refresh is
              the same. A self-hosted agent is its own agent provider and self-issues agent tokens,
              so there is no refresh request and no jkt-jwt at all.
            </p>
          </div>
        </div>
      </section>

      {/* Further reading */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          href="/bootstrap/renewal-mobile"
          className="group rounded-xl border border-border bg-card p-5 space-y-2 hover:border-blue-500/40 transition-colors"
        >
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">Walkthrough</p>
          <p className="text-sm font-semibold">Token Refresh — Mobile →</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The three steps of a two-key refresh, with real tokens and the signature base.
          </p>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground group-hover:text-foreground">
            Explore <ArrowRight className="h-3 w-3" />
          </span>
        </Link>
        <Link
          href="/foundations/schemes"
          className="group rounded-xl border border-border bg-card p-5 space-y-2 hover:border-cyan-500/40 transition-colors"
        >
          <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">Foundations</p>
          <p className="text-sm font-semibold">Signature-Key Schemes →</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            jwt for agents, jwks_uri for servers, and the schemes AAuth leaves out.
          </p>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground group-hover:text-foreground">
            Explore <ArrowRight className="h-3 w-3" />
          </span>
        </Link>
      </section>

      <section className="rounded-xl border border-border bg-card p-6 space-y-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Further reading
        </p>
        <ul className="space-y-2 text-sm">
          <li>
            <a
              href="https://datatracker.ietf.org/doc/draft-hardt-aauth-bootstrap/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              AAuth Bootstrap · Two-Key Refresh <ExternalLink className="h-3 w-3" />
            </a>
          </li>
          <li>
            <a
              href="https://openid.net/specs/openid-signature-keys-1_0.html#jkt-jwt-scheme"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              OpenID Signature Keys 1.0 · jkt-jwt scheme{" "}
              <ExternalLink className="h-3 w-3" />
            </a>
          </li>
          <li>
            <a
              href="https://www.rfc-editor.org/rfc/rfc7638"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              RFC 7638 — JSON Web Key Thumbprint <ExternalLink className="h-3 w-3" />
            </a>
          </li>
          <li>
            <a
              href="https://www.rfc-editor.org/rfc/rfc7800"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              RFC 7800 — Proof-of-Possession Key Semantics for JWTs{" "}
              <ExternalLink className="h-3 w-3" />
            </a>
          </li>
        </ul>
      </section>
    </div>
  );
}
