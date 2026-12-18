import Link from "next/link";
import { ArrowRight, CheckCircle, XCircle } from "lucide-react";

// Keying Material, AAuth Protocol 1.0: agents MUST use the jwt scheme. Which token they present
// depends on what the recipient needs to know; all three carry the same key in cnf. Servers
// signing their own requests use jwks_uri.
const MODES = [
  {
    id: "agent-token",
    label: "Agent Token",
    sublabel: "sig=jwt · aa-agent+jwt",
    color: "text-blue-600 dark:text-blue-400",
    border: "border-blue-500/40",
    href: "/signing/identity",
    sigKeyHeader: 'sig=jwt;jwt="eyJhbGciOiJFZDI1NTE5Iiwia2lkIjoi…dHlwIjoiYWEtYWdlbnQrand0In0…"',
    sigKeyHighlight: "text-blue-700 dark:text-blue-300",
    presentedTo: "The PS and the AP always; a resource for agent identity and resource-managed access",
    resourceLearns: "Which agent: sub names it",
    useCase: "Identity-based access in place of API keys, every request to the PS, and the first request to a resource",
    features: { proofOfKey: true, agentId: true, person: false, authz: false },
  },
  {
    id: "person-token",
    label: "Person Token",
    sublabel: "sig=jwt · aa-person+jwt",
    color: "text-purple-600 dark:text-purple-400",
    border: "border-purple-500/40",
    href: "/access/person-identity",
    sigKeyHeader: 'sig=jwt;jwt="eyJhbGciOiJFZDI1NTE5Iiwia2lkIjoi…dHlwIjoiYWEtcGVyc29uK2p3dCJ9…"',
    sigKeyHighlight: "text-purple-700 dark:text-purple-300",
    presentedTo: "A resource, at its authorization endpoint or where it needs the person's identity",
    resourceLearns: "Which person: iss (the PS) and sub",
    useCase: "Asking a resource for a resource token, and person-identity access",
    features: { proofOfKey: true, agentId: false, person: true, authz: false },
  },
  {
    id: "auth-token",
    label: "Auth Token",
    sublabel: "sig=jwt · aa-auth+jwt",
    color: "text-green-600 dark:text-green-400",
    border: "border-green-500/40",
    href: "/access/federated",
    sigKeyHeader: 'sig=jwt;jwt="eyJhbGciOiJFZDI1NTE5Iiwia2lkIjoi…dHlwIjoiYWEtYXV0aCtqd3QifQ…"',
    sigKeyHighlight: "text-green-700 dark:text-green-300",
    presentedTo: "A resource, once it has authorized the agent",
    resourceLearns: "What is authorized: scope, the person as (ps, sub), and mission_s256 if any",
    useCase: "Every call the resource authorizes on a grant",
    features: { proofOfKey: true, agentId: false, person: true, authz: true },
  },
  {
    id: "server",
    label: "Server",
    sublabel: "sig=jwks_uri",
    color: "text-orange-600 dark:text-orange-400",
    border: "border-orange-500/40",
    href: "/access/federated",
    sigKeyHeader: 'sig=jwks_uri;id="https://ps.example";dwk="aauth-person.json";kid="ps-key-1"',
    sigKeyHighlight: "text-orange-700 dark:text-orange-300",
    presentedTo: "A PS, AS, AP or resource making a request in its own right: PS-to-AS token requests, revocations, polls of their pending URLs",
    resourceLearns: "Which server: id is its issuer, and the key comes from its metadata's jwks_uri",
    useCase: "Server-to-server requests. Never used by an agent",
    features: { proofOfKey: true, agentId: false, person: false, authz: false },
  },
];

const FEATURES: { key: keyof typeof MODES[0]["features"]; label: string }[] = [
  { key: "proofOfKey", label: "Proof of key possession" },
  { key: "agentId", label: "Agent identifier disclosed to the recipient" },
  { key: "person", label: "Identifies the person" },
  { key: "authz", label: "Carries an authorization grant" },
];

export default function SigningComparePage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10 space-y-10">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Message Signing</p>
        <h1 className="text-3xl font-bold">What an Agent Presents</h1>
        <p className="text-muted-foreground max-w-2xl">
          Every AAuth request is signed with HTTP Message Signatures (RFC 9421), and an agent always
          uses the <code className="text-[11px] bg-muted rounded px-1">jwt</code> scheme. What
          changes is the token it presents in{" "}
          <code className="text-[11px] bg-muted rounded px-1">Signature-Key</code>, which depends on
          what the recipient needs to know. All three carry the same key in{" "}
          <code className="text-[11px] bg-muted rounded px-1">cnf</code>, so the signature is
          verified the same way. Servers signing their own requests use{" "}
          <code className="text-[11px] bg-muted rounded px-1">jwks_uri</code>. AAuth does not use{" "}
          <code className="text-[11px] bg-muted rounded px-1">hwk</code>; see{" "}
          <Link href="/signing/pseudonymous" className="underline underline-offset-2">Scheme Rejection</Link>.
        </p>
      </div>

      {/* Signature-Key header */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Signature-Key Header</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {MODES.map((m) => (
            <div key={m.id} className={`rounded-xl border ${m.border} bg-card p-4 space-y-3`}>
              <div>
                <p className={`text-sm font-semibold ${m.color}`}>{m.label}</p>
                <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{m.sublabel}</p>
              </div>
              <div className="rounded-md bg-muted/50 p-2.5 min-h-[60px] flex items-start">
                <p className={`text-[10px] font-mono leading-relaxed break-all ${m.sigKeyHighlight}`}>
                  {m.sigKeyHeader}
                </p>
              </div>
              <Link href={m.href} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                Live demo <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Feature matrix */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Capabilities</h2>
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/20">
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground w-64">Feature</th>
                {MODES.map((m) => (
                  <th key={m.id} className="px-4 py-3 text-center">
                    <span className={`text-xs font-semibold ${m.color}`}>{m.label}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FEATURES.map((f, i) => (
                <tr key={f.key} className={`border-b border-border ${i % 2 ? "bg-muted/10" : ""}`}>
                  <td className="px-5 py-3 text-xs text-muted-foreground">{f.label}</td>
                  {MODES.map((m) => (
                    <td key={m.id} className="px-4 py-3">
                      <div className="flex justify-center">
                        {m.features[f.key]
                          ? <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                          : <XCircle className="h-4 w-4 text-zinc-700" />}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-b border-border bg-muted/5">
                <td className="px-5 py-3 text-xs text-muted-foreground">Presented to</td>
                {MODES.map((m) => (
                  <td key={m.id} className="px-4 py-3 text-center text-[11px] text-muted-foreground leading-snug">{m.presentedTo}</td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-xs text-muted-foreground">Recipient learns</td>
                {MODES.map((m) => (
                  <td key={m.id} className="px-4 py-3 text-center text-[11px] text-muted-foreground leading-snug">{m.resourceLearns}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Use cases */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">When to use each</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {MODES.map((m) => (
            <div key={m.id} className={`rounded-xl border ${m.border} bg-card p-4 space-y-2`}>
              <p className={`text-xs font-semibold ${m.color}`}>{m.label}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{m.useCase}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Anatomy */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-sm font-semibold">Anatomy of an HTTP Message Signature (every request)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: "1. Build signature base",
              code: `"@method": GET\n"@authority": api.example\n"@path": /data\n"signature-key": sig=jwt;jwt="eyJ…"\n"@signature-params": (…);created=1700000000`,
            },
            {
              step: "2. Sign with the key in cnf.jwk; its alg decides the algorithm",
              code: `Signature-Input: sig=\n  ("@method" "@authority"\n   "@path" "signature-key")\n  ;created=1700000000`,
            },
            {
              step: "3. Attach 3 headers to request",
              code: `Signature-Key: sig=<scheme>…\nSignature-Input: sig=(…)\nSignature: sig=:base64url…:`,
            },
          ].map(({ step, code }) => (
            <div key={step} className="space-y-2">
              <p className="text-[11px] font-semibold text-foreground">{step}</p>
              <pre className="rounded bg-muted/50 p-3 text-[10px] font-mono text-muted-foreground leading-relaxed whitespace-pre-wrap break-all">
                {code}
              </pre>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
