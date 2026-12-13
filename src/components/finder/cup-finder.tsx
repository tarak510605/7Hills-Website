"use client";

import { ArrowLeft, ArrowRight, Coffee, CupSoda, Droplets, Flame, IceCreamBowl, RotateCcw, Snowflake, Soup } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { useInitialSearch } from "@/lib/client/use-initial-search";
import {
  defaultTemp,
  guidanceFor,
  recommendProducts,
  SERVE_LABEL,
  SERVES,
  VOLUME_INFO,
  VOLUMES,
  type Serve,
  type Temp,
  type Volume,
} from "@/lib/domain/finder";
import { WALL_LABEL } from "@/lib/domain/specs";
import type { CatalogProduct } from "@/types/catalog";

const SERVE_ICON: Record<Serve, typeof Coffee> = {
  tea: Coffee,
  coffee: Coffee,
  cold: CupSoda,
  soup: Soup,
  "ice-cream": IceCreamBowl,
  water: Droplets,
};

function Choice({
  name,
  value,
  checked,
  onChange,
  title,
  detail,
  Icon,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  detail?: string;
  Icon?: typeof Coffee;
}) {
  const id = `${name}-${value}`;
  return (
    <div>
      <input type="radio" id={id} name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <label
        htmlFor={id}
        className="flex h-full cursor-pointer flex-col gap-2 rounded-card border-2 border-line bg-card p-4 transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:shadow-stack peer-checked:border-forest peer-checked:shadow-stack peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-hill sm:p-5"
      >
        {Icon && <Icon className="size-6 text-hill-ink" aria-hidden />}
        <span className="font-display text-lg text-ink">{title}</span>
        {detail && <span className="text-sm text-ink-soft">{detail}</span>}
      </label>
    </div>
  );
}

interface FinderProps {
  products: CatalogProduct[];
  /** Server-rendered cards keyed by product id. */
  cards: Record<string, ReactNode>;
}

/** Pre-selects "what you serve" from a link like /cup-finder?serve=tea, read without suspending. */
export function CupFinder(props: FinderProps) {
  const s = new URLSearchParams(useInitialSearch()).get("serve");
  const serve = s && (SERVES as readonly string[]).includes(s) ? (s as Serve) : null;
  return <CupFinderView key={serve ?? ""} {...props} initialServe={serve} />;
}

function CupFinderView({ products, cards, initialServe }: FinderProps & { initialServe: Serve | null }) {
  const [step, setStep] = useState(initialServe ? 1 : 0);
  const [serve, setServe] = useState<Serve | null>(initialServe);
  const [volume, setVolume] = useState<Volume | null>(null);
  const [temp, setTemp] = useState<Temp | null>(initialServe ? defaultTemp(initialServe) : null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const input = useMemo(() => (serve && volume && temp ? { serve, volume, temp } : null), [serve, volume, temp]);
  const guide = useMemo(() => (input ? guidanceFor(input) : null), [input]);
  const recs = useMemo(() => (input ? recommendProducts(products, input) : []), [products, input]);

  const titles = ["What will you serve?", "How much per cup?", "Served hot or cold?", "Our recommendation"];

  return (
    <div className="container-page">
      <div className="paper-card mx-auto max-w-4xl p-5 sm:p-10">
        <ol className="flex items-center gap-2" aria-label="Progress">
          {titles.map((t, i) => (
            <li key={t} className="flex flex-1 items-center gap-2" aria-current={i === step ? "step" : undefined}>
              <span className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= step ? "bg-forest" : "bg-line"}`} />
              <span className="sr-only">
                Step {i + 1}: {t}
                {i < step ? " (done)" : ""}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm font-semibold text-ink-muted tnum">
          Step {Math.min(step + 1, 4)} of 4
        </p>
        <h2 ref={headingRef} tabIndex={-1} className="mt-1 text-h2 outline-none">
          {titles[step]}
        </h2>

        <div className="mt-8">
          {step === 0 && (
            <fieldset>
              <legend className="sr-only">{titles[0]}</legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {SERVES.map((s) => (
                  <Choice
                    key={s}
                    name="serve"
                    value={s}
                    checked={serve === s}
                    onChange={() => {
                      setServe(s);
                      setTemp(defaultTemp(s));
                    }}
                    title={SERVE_LABEL[s]}
                    Icon={SERVE_ICON[s]}
                  />
                ))}
              </div>
            </fieldset>
          )}
          {step === 1 && (
            <fieldset>
              <legend className="sr-only">{titles[1]}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {VOLUMES.map((v) => (
                  <Choice key={v} name="volume" value={v} checked={volume === v} onChange={() => setVolume(v)} title={VOLUME_INFO[v].label} detail={VOLUME_INFO[v].range} />
                ))}
              </div>
            </fieldset>
          )}
          {step === 2 && (
            <fieldset>
              <legend className="sr-only">{titles[2]}</legend>
              <div className="grid grid-cols-2 gap-3">
                <Choice name="temp" value="hot" checked={temp === "hot"} onChange={() => setTemp("hot")} title="Hot" detail="Tea, coffee, soup" Icon={Flame} />
                <Choice name="temp" value="cold" checked={temp === "cold"} onChange={() => setTemp("cold")} title="Cold" detail="Juice, soft drinks, desserts" Icon={Snowflake} />
              </div>
            </fieldset>
          )}
          {step === 3 && input && guide && (
            <div aria-live="polite">
              <p className="text-lead text-ink-soft">
                For <strong className="text-ink">{VOLUME_INFO[input.volume].label.toLowerCase()} {input.temp}</strong>{" "}
                <strong className="text-ink">{SERVE_LABEL[input.serve].toLowerCase()}</strong>, look for:
              </p>
              <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-card bg-forest p-5 text-paper">
                  <dt className="text-sm text-paper/75">Paper weight</dt>
                  <dd className="mt-1 font-display text-3xl tnum">{guide.gsm}</dd>
                </div>
                <div className="rounded-card bg-hill-soft p-5">
                  <dt className="text-sm text-hill-ink">Wall type</dt>
                  <dd className="mt-1 font-display text-3xl text-ink">{WALL_LABEL[guide.wall]}</dd>
                </div>
              </dl>
              <p className="mt-5 text-ink-soft">{guide.wallReason}</p>
              <ul className="mt-4 space-y-2 text-ink-soft">
                {guide.notes.map((n) => (
                  <li key={n} className="flex gap-2">
                    <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-hill" aria-hidden />
                    {n}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm">
                <Link href="/guide" className="font-semibold text-forest underline underline-offset-4">
                  Read the full cup size &amp; GSM guide
                </Link>
              </p>
            </div>
          )}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft className="size-4" aria-hidden /> Back
            </Button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <Button
              onClick={() => setStep((s) => s + 1)}
              disabled={(step === 0 && !serve) || (step === 1 && !volume) || (step === 2 && !temp)}
            >
              {step === 2 ? "See recommendation" : "Next"} <ArrowRight className="size-4" aria-hidden />
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setStep(0);
                setServe(null);
                setVolume(null);
                setTemp(null);
              }}
            >
              <RotateCcw className="size-4" aria-hidden /> Start again
            </Button>
          )}
        </div>
      </div>

      {step === 3 && (
        <section aria-labelledby="recs-title" className="mx-auto mt-12 max-w-6xl">
          <h2 id="recs-title" className="text-h3">
            {recs.length ? "Products that fit" : "We'll find the right cup for you"}
          </h2>
          {recs.length ? (
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {recs.map((r) => (
                <li key={r.product.id} className="flex flex-col gap-3">
                  {cards[r.product.id]}
                  {r.reasons.length > 0 && (
                    <ul className="space-y-1 px-1 text-sm text-ink-soft">
                      {r.reasons.map((x) => (
                        <li key={x}>✓ {x}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-6 rounded-card border border-dashed border-line-strong p-8 text-center">
              <p className="text-ink-soft">Nothing in the catalogue matches exactly. Tell us what you serve and we&apos;ll suggest an option.</p>
              <ButtonLink href="/enquiry" className="mt-5">
                Send an enquiry
              </ButtonLink>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
