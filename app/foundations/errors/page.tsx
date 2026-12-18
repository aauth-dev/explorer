import Link from "next/link";
import { ArrowRight, ExternalLink, Layers, AlertCircle } from "lucide-react";

const C = ({ children }: { children: React.ReactNode }) => (
  <code className="text-[10px] bg-muted/50 rounded px-1">{children}</code>
);

// The order follows the verification steps of AAuth Protocol 1.0. AAuth answers every
// signature failure with 401, where OpenID Signature Keys uses 400 for most of them.
const ERROR_CODES = [
  {
    code: "invalid_signature",
    when: "A Signature, Signature-Input or Signature-Key header is missing, Signature-Key has more than one member, created is older than the validity window (60 seconds by default), or the signature does not verify.",
    extra: null,
  },
  {
    code: "invalid_input",
    when: "Signature-Input does not cover the required components: @method, @authority, @path and signature-key always; @query when the target has a query; content-type and content-digest on a body to a PS or AS endpoint, an authorization endpoint or a revocation endpoint; and anything the resource lists in additional_signature_components.",
    extra: (
      <>
        Signature-Error SHOULD carry <C>required_input</C> listing the components the server
        requires.
      </>
    ),
  },
  {
    code: "clock_skew",
    when: "The signature's created, or the iat of the JWT in Signature-Key, is further ahead of the server's clock than the validity window.",
    extra: (
      <>
        Nothing is wrong with the request. The sender MAY present the same JWT again once its clock
        catches up, using the response&apos;s <C>Date</C> to judge how long.
      </>
    ),
  },
  {
    code: "unsupported_scheme",
    when: "The Signature-Key scheme is one the server does not implement, or one AAuth does not use at this endpoint. Agents MUST use jwt, so hwk or jwks_uri from an agent is refused here.",
    extra: (
      <>
        Include <C>Accept-Signature-Scheme</C> naming the schemes the server accepts.
      </>
    ),
  },
  {
    code: "invalid_key",
    when: "The key cannot be parsed, or its kty or crv disagrees with its alg.",
    extra: null,
  },
  {
    code: "unknown_key",
    when: "For sig=jwks_uri, and for JWT issuer keys: the kid is not in the signer's JWKS.",
    extra: <>Refresh the JWKS once before returning it, at most once a minute per issuer.</>,
  },
  {
    code: "invalid_jwt",
    when: "The JWT in Signature-Key is malformed, its typ or dwk is wrong, or its signature fails verification.",
    extra: null,
  },
  {
    code: "expired_jwt",
    when: "The JWT in Signature-Key has passed its exp, judged by the server's own clock with no tolerance.",
    extra: null,
  },
  {
    code: "revoked_jwt",
    when: "The JWT verifies and has not expired, but the server holds a revocation for it from its issuer.",
    extra: (
      <>
        A resource refusing a revoked auth token SHOULD add{" "}
        <C>AAuth-Requirement: requirement=person-token</C>. For a revoked agent token nothing
        repairs it; the agent gets a fresh one from its provider.
      </>
    ),
  },
  {
    code: "issuer_missing",
    when: "The metadata document fetched to discover the signer's keys has no issuer member.",
    extra: null,
  },
  {
    code: "issuer_mismatch",
    when: "The metadata document's issuer does not match the identity it was fetched under: the id parameter for jwks_uri, or the JWT's iss.",
    extra: null,
  },
  {
    code: "unsupported_algorithm",
    when: "The key's alg is absent, is a polymorphic identifier such as EdDSA, or names an algorithm or key type the server does not implement.",
    extra: (
      <>
        Include <C>Accept-Signature-Alg</C> naming the algorithms the server accepts, such as{" "}
        <C>Ed25519, ES256</C>.
      </>
    ),
  },
];

const BODY_CODES = [
  { code: "invalid_request", status: "400", when: "Malformed JSON or a missing required field." },
  { code: "invalid_resource_token", status: "400", when: "Resource token malformed or its signature fails. expired_ and revoked_ variants follow the same pattern." },
  { code: "invalid_presented_token", status: "400", when: "The person token or auth token sent as presented_token fails verification against the resource token." },
  { code: "invalid_agent_token", status: "400", when: "AS token endpoint only: the agent_token parameter the PS passed fails verification. expired_agent_token when it has expired." },
  { code: "clock_skew", status: "400", when: "A token carried as a request parameter has an iat too far ahead of the verifier's clock." },
  { code: "denied", status: "403", when: "Refused on policy, at once or on a poll. One code for the PS, the AS and the mission endpoint." },
  { code: "user_unreachable", status: "403", when: "The PS cannot reach the person and the agent did not declare the interaction capability." },
  { code: "mission_not_found", status: "404", when: "No such mission, or the agent does not own it. The two cases are indistinguishable." },
  { code: "mission_terminated", status: "403", when: "The mission is no longer active. termination_reason is OPTIONAL context." },
  { code: "as_unreachable", status: "502", when: "PS only: it could not obtain an auth token from the AS." },
];

export default function ErrorModelPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-10 space-y-12">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">Foundations</p>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Error Model</h1>
        <p className="text-muted-foreground max-w-3xl leading-relaxed">
          AAuth adopts the <code className="text-[11px] bg-muted rounded px-1">Signature-Error</code>{" "}
          response header from OpenID Signature Keys. Every signature failure returns a{" "}
          <code className="text-[11px] bg-muted rounded px-1">401</code> with a machine-readable
          error code in that header; the response body is not authoritative. Errors that are not
          about the signature, such as a refused token request, travel in the body instead.
        </p>
      </div>

      {/* Anatomy */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Anatomy
        </h2>
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <pre className="rounded bg-muted/50 p-4 text-[11px] font-mono text-muted-foreground overflow-x-auto">
{`HTTP/1.1 401 Unauthorized
Signature-Error: error=invalid_input,
    required_input=("@method" "@authority" "@path"
    "signature-key" "content-digest")
Content-Type: application/problem+json

{
  "type": "urn:openid:sk:sig-error:invalid_input",
  "title": "Missing required covered components",
  "status": 401
}`}
          </pre>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The header is the authoritative source. Problem Details (RFC 9457) in the body is a
            convenience for operators — machine clients MUST read the header.
          </p>
        </div>
      </section>

      {/* Error codes */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Signature errors (all 401)
        </h2>
        <p className="text-xs text-muted-foreground max-w-3xl leading-relaxed">
          In the order a server runs its verification steps. OpenID Signature Keys uses 400 for most
          of these; AAuth uses 401 for every one, so an agent treats them all as &quot;sign
          again&quot;.
        </p>
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/20">
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground w-56">
                  error
                </th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">
                  When it fires
                </th>
              </tr>
            </thead>
            <tbody>
              {ERROR_CODES.map((e, i) => (
                <tr
                  key={e.code}
                  className={`border-b border-border ${i % 2 ? "bg-muted/10" : ""}`}
                >
                  <td className="px-5 py-4 align-top">
                    <code className="text-[11px] font-mono text-red-700 dark:text-red-300 bg-red-500/10 rounded px-2 py-0.5">
                      {e.code}
                    </code>
                  </td>
                  <td className="px-5 py-4 align-top text-xs text-muted-foreground leading-relaxed space-y-2">
                    <p>{e.when}</p>
                    {e.extra && <p className="text-[11px] text-muted-foreground/80">{e.extra}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Body errors */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Errors in the response body
        </h2>
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <pre className="rounded bg-muted/50 p-4 text-[11px] font-mono text-muted-foreground overflow-x-auto">
{`HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "error": "expired_resource_token",
  "detail": "The resource token expired; obtain a new
    resource token from the resource and retry."
}`}
          </pre>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Once the signature has verified, AAuth endpoints report errors as RFC 9457 problem
            details. <C>error</C> is REQUIRED and is the one member a receiver acts on.{" "}
            <C>detail</C> is OPTIONAL Markdown for people, and a receiver sanitizes it before
            rendering. AAuth defines no problem <C>type</C> URIs, so receivers MUST NOT rely on{" "}
            <C>type</C>. A token carried as a request parameter that fails is reported here with its
            own code, following <C>&lt;invalid|expired|revoked&gt;_&lt;parameter&gt;_token</C>; the
            token in the Signature-Key header is a signature failure and has no code here.
          </p>
          <table className="w-full text-sm">
            <tbody>
              {BODY_CODES.map((e, i) => (
                <tr key={e.code} className={`border-t border-border ${i % 2 ? "bg-muted/10" : ""}`}>
                  <td className="px-3 py-2 align-top w-56">
                    <code className="text-[11px] font-mono text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded px-2 py-0.5">
                      {e.code}
                    </code>
                  </td>
                  <td className="px-3 py-2 align-top text-xs text-muted-foreground font-mono w-16">
                    {e.status}
                  </td>
                  <td className="px-3 py-2 align-top text-xs text-muted-foreground leading-relaxed">
                    {e.when}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-muted-foreground/80 leading-relaxed">
            A selection from the token endpoint codes. Polling adds <C>abandoned</C>,{" "}
            <C>expired</C>, <C>revoked</C>, <C>invalid_code</C> and <C>slow_down</C>.
          </p>
        </div>
      </section>

      {/* 403 vs 401 */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Authentication vs Authorization
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-red-500/40 bg-red-500/5 p-5 space-y-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-700 dark:text-red-300" />
              <p className="text-sm font-semibold text-red-700 dark:text-red-300">401 + Signature-Error</p>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              The signature or its keying material is wrong. The client can (and often should)
              retry with corrected parameters.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 space-y-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-semibold text-foreground">403 Forbidden</p>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Signature verified and identity is known, but policy denies the request. The response
              MUST NOT include <code className="text-[10px]">Signature-Error</code>,{" "}
              <code className="text-[10px]">Accept-Signature-Scheme</code> or{" "}
              <code className="text-[10px]">Accept-Signature-Alg</code>: this isn&apos;t a signing
              problem. The reason is in the body, for example <code className="text-[10px]">denied</code>.
            </p>
          </div>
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
              ← HTTP Signatures Profile
            </Link>
          </li>
          <li>
            <Link
              href="/foundations/schemes"
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              Signature-Key Schemes <ArrowRight className="h-3 w-3" />
            </Link>
          </li>
          <li>
            <a
              href="https://openid.net/specs/openid-signature-keys-1_0.html#error-codes"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              OpenID Signature Keys 1.0 · Signature-Error <ExternalLink className="h-3 w-3" />
            </a>
          </li>
        </ul>
      </section>
    </div>
  );
}
