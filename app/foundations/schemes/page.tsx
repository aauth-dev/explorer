import Link from "next/link";
import { ArrowRight, ExternalLink, Layers, CheckCircle, XCircle } from "lucide-react";

// Keying Material, AAuth Protocol 1.0. Agents MUST use jwt and MUST NOT use jwks_uri or hwk.
// Servers making requests in their own right use jwks_uri with dwk. jkt-jwt appears only in the
// agent provider's key-refresh ceremony (Bootstrap); self-jwt only in AAuth Events.
const SCHEMES = [
  {
    id: "jwt",
    name: "jwt",
    fullName: "JWT Confirmation Key",
    tier: "Agents",
    tierColor: "text-blue-600 dark:text-blue-400",
    tierBorder: "border-blue-500/40",
    summary:
      "A signed JWT (with iss and dwk) carries the public key in its cnf claim. The verifier checks the JWT against its issuer's keys, then verifies the HTTP signature with the cnf key.",
    example: 'sig=jwt;jwt="eyJhbGciOiJFZDI1NTE5Iiwia2lkIjoiYWdlbnQta2V5LTEiLCJ0eXAiOiJhYS1hZ2VudCtqd3QifQ…"',
    whenUsed:
      "Every agent request. The agent presents its agent token, a person token, or an auth token, depending on what the recipient needs to know. The JWT typ says which.",
    trust:
      "Whatever the token asserts (which agent, which person, or what is authorized), vouched for by the token's issuer and bound to the signing key.",
    href: "/signing/identity",
  },
  {
    id: "jwks_uri",
    name: "jwks_uri",
    fullName: "JWKS URI Discovery",
    tier: "Servers",
    tierColor: "text-orange-600 dark:text-orange-400",
    tierBorder: "border-orange-500/40",
    summary:
      "The Signature-Key names the signer's issuer. The verifier fetches {id}/.well-known/{dwk}, checks its issuer, reads jwks_uri and selects the key by kid.",
    example: 'sig=jwks_uri;id="https://ps.example";dwk="aauth-person.json";kid="ps-key-1"',
    whenUsed:
      "A PS, AS, AP or resource making a request in its own right: a PS-to-AS token request, a revocation, or a poll of the pending URL either returns. id MUST be the server's issuer and dwk its metadata document name.",
    trust:
      "The server's identity, bound to an HTTPS origin. Agents MUST NOT use this scheme.",
    href: "/access/federated",
  },
  {
    id: "jkt-jwt",
    name: "jkt-jwt",
    fullName: "JKT JWT Self-Issued Key Delegation",
    tier: "Bootstrap only",
    tierColor: "text-purple-600 dark:text-purple-400",
    tierBorder: "border-purple-500/40",
    summary:
      "A JWT signed by a hardware key, with that key in its header, delegates to a fast ephemeral key via cnf. Its iss is the hardware key's thumbprint URI, urn:openid:sk:jkt:sha-256:….",
    example: 'sig=jkt-jwt;jwt="eyJhbGciOiJFUzI1NiIsInR5cCI6ImprdC1zMjU2K2p3dCIs…"',
    whenUsed:
      "Only the agent provider's key-refresh ceremony in Bootstrap, where a device proves it still holds its enclave key to get a fresh agent token. Not used for AAuth resource, PS or AS requests.",
    trust:
      "A stable pseudonymous device identity: the same enclave key, trusted on first use.",
    href: "/signing/hardware-backed",
  },
];

const NOT_USED = [
  {
    id: "hwk",
    name: "hwk",
    fullName: "Header Web Key",
    reason:
      "An inline public key with no issuer. AAuth does not use hwk: the agent token is the minimum AAuth credential. A resource that receives it answers unsupported_scheme with Accept-Signature-Scheme: jwt. Bootstrap mentions it only for an agent provider's own enrollment endpoint, which is not an AAuth request.",
    href: "/signing/pseudonymous",
  },
  {
    id: "self-jwt",
    name: "self-jwt",
    fullName: "Self-Issued JWT",
    reason:
      "The signer and the JWT issuer are the same party. Not used by the protocol itself; the AAuth Events companion specification defines it for the event tokens resources send.",
    href: null,
  },
  {
    id: "jwks",
    name: "jwks",
    fullName: "Direct JWKS",
    reason: "A JWKS fetched straight from the signer's HTTPS URL. AAuth discovers server keys through metadata and dwk instead.",
    href: null,
  },
  {
    id: "x509",
    name: "x509",
    fullName: "X.509 Certificate Chain",
    reason:
      "AAuth relies on JWK-based discovery (dwk and jwks_uri) and doesn't depend on PKI.",
    href: null,
  },
  {
    id: "cached",
    name: "cached",
    fullName: "Cached Assertion",
    reason:
      "A reference to an assertion the verifier has already cached. Defined by OpenID Signature Keys; AAuth does not profile it.",
    href: null,
  },
];

export default function SchemesPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-10 space-y-12">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">Foundations</p>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Signature-Key Schemes</h1>
        <p className="text-muted-foreground max-w-3xl leading-relaxed">
          OpenID Signature Keys defines eight schemes for conveying a signing key. AAuth uses two
          of them, one for each kind of signer: agents use <code className="text-[11px] bg-muted rounded px-1">jwt</code>,
          and servers use <code className="text-[11px] bg-muted rounded px-1">jwks_uri</code>.
          A third, <code className="text-[11px] bg-muted rounded px-1">jkt-jwt</code>, appears only
          in Bootstrap. This page maps which scheme does what and where each lives in the protocol.
        </p>
      </div>

      {/* Who signs how */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Who signs with which scheme
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-blue-500/40 bg-blue-500/5 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">Agents</p>
              <code className="text-[11px] font-mono text-blue-700 dark:text-blue-300 bg-blue-500/10 rounded px-2 py-0.5">
                sig=jwt
              </code>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Agents MUST use <code className="text-[10px]">jwt</code> for AAuth resource, PS and AS
              requests, and MUST NOT use <code className="text-[10px]">jwks_uri</code> or{" "}
              <code className="text-[10px]">hwk</code>. A resource that acts as an agent to reach a
              downstream resource signs as an agent too, with its own agent token.
            </p>
          </div>
          <div className="rounded-xl border border-orange-500/40 bg-orange-500/5 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-orange-700 dark:text-orange-300">Servers</p>
              <code className="text-[11px] font-mono text-orange-700 dark:text-orange-300 bg-orange-500/10 rounded px-2 py-0.5">
                sig=jwks_uri
              </code>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              A PS, AS, AP or resource making a request this protocol defines in its own right MUST
              use <code className="text-[10px]">jwks_uri</code>, with <code className="text-[10px]">id</code>{" "}
              set to its issuer and <code className="text-[10px]">dwk</code> to its metadata document:{" "}
              <code className="text-[10px]">aauth-person.json</code>, <code className="text-[10px]">aauth-access.json</code>,{" "}
              <code className="text-[10px]">aauth-agent.json</code> or <code className="text-[10px]">aauth-resource.json</code>.
            </p>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          A server states what it accepts with <code className="text-[10px]">Accept-Signature-Scheme</code>{" "}
          and <code className="text-[10px]">Accept-Signature-Alg</code>, and rejects any other scheme with{" "}
          <code className="text-[10px]">unsupported_scheme</code>.
        </p>
      </section>

      {/* Schemes */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Schemes AAuth uses
        </h2>
        <div className="grid grid-cols-1 gap-4">
          {SCHEMES.map((s) => (
            <div
              key={s.id}
              className={`rounded-xl border ${s.tierBorder} bg-card p-5 space-y-3`}
            >
              <div className="flex flex-wrap items-baseline gap-3">
                <code className={`text-sm font-mono font-semibold ${s.tierColor}`}>
                  sig={s.name}
                </code>
                <span className="text-xs text-muted-foreground">{s.fullName}</span>
                <span className={`ml-auto text-[10px] font-mono ${s.tierColor} uppercase tracking-wider`}>
                  {s.tier}
                </span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{s.summary}</p>
              <pre className="rounded bg-muted/50 p-3 text-[10px] font-mono text-muted-foreground overflow-x-auto">
                Signature-Key: {s.example}
              </pre>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    When AAuth uses it
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{s.whenUsed}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    What the verifier learns
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{s.trust}</p>
                </div>
              </div>
              <Link
                href={s.href}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                Live demo <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Not used */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Not used by AAuth
        </h2>
        <div className="grid grid-cols-1 gap-4">
          {NOT_USED.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-dashed border-border bg-muted/10 p-5 space-y-2"
            >
              <div className="flex flex-wrap items-baseline gap-3">
                <code className="text-sm font-mono font-semibold text-muted-foreground">
                  sig={s.name}
                </code>
                <span className="text-xs text-muted-foreground">{s.fullName}</span>
                <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                  <XCircle className="h-3 w-3" /> not in AAuth
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{s.reason}</p>
              {s.href && (
                <Link
                  href={s.href}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  What happens if an agent tries it <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Capability matrix */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Scheme properties at a glance
        </h2>
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/20">
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Property</th>
                {SCHEMES.map((s) => (
                  <th key={s.id} className="px-4 py-3 text-center">
                    <code className={`text-xs font-mono ${s.tierColor}`}>{s.name}</code>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                { label: "Identifies the signer", values: [true, true, false] },
                { label: "Key discovered through metadata and JWKS", values: [true, true, false] },
                { label: "Embeds a JWT", values: [true, false, true] },
                { label: "Hardware-backed (typical)", values: [false, false, true] },
                { label: "Carries an AAuth token", values: [true, false, false] },
              ].map((row, i) => (
                <tr key={row.label} className={`border-b border-border ${i % 2 ? "bg-muted/10" : ""}`}>
                  <td className="px-5 py-3 text-xs text-muted-foreground">{row.label}</td>
                  {row.values.map((v, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="flex justify-center">
                        {v === true && <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />}
                        {v === false && <XCircle className="h-4 w-4 text-zinc-700" />}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Further reading */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Further reading
        </p>
        <ul className="space-y-2 text-sm">
          <li>
            <Link
              href="/foundations/profile"
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              ← HTTP Signatures Profile (what AAuth pins down)
            </Link>
          </li>
          <li>
            <a
              href="https://openid.net/specs/openid-signature-keys-1_0.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              OpenID Signature Keys 1.0 · full scheme grammar, structured-fields parsing,
              label correlation, multiple-signature rules, and the scheme registry{" "}
              <ExternalLink className="h-3 w-3" />
            </a>
          </li>
        </ul>
      </section>
    </div>
  );
}
