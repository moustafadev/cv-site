import {getTranslations} from "next-intl/server";
import {Reveal} from "@/components/cv/Reveal";
import {ArrowUpRightIcon, LinkedInIcon, SparkleIcon} from "@/components/cv/icons";
import {localePath, type Locale} from "@/i18n/routing";
import {hasTestimonialsStore, listApprovedTestimonials, type Testimonial} from "@/lib/testimonials";

async function load(): Promise<Testimonial[]> {
  if (!hasTestimonialsStore()) return [];
  try {
    return await listApprovedTestimonials();
  } catch (error) {
    console.error("[testimonials] list failed", error);
    return [];
  }
}

/**
 * Approved recommendations. Deliberately no Review/AggregateRating markup: Google treats
 * reviews an entity publishes about itself as self-serving and ineligible for rich results.
 */
export async function Testimonials({locale}: {locale: Locale}) {
  const items = await load();
  if (items.length === 0) return null;
  const t = await getTranslations("testimonials");

  return (
    <section id="testimonials" className="container-page scroll-mt-24 py-16 md:py-24">
      <Reveal>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-sm font-medium uppercase tracking-[0.2em] text-accent">
              <SparkleIcon className="h-3.5 w-3.5" />
              {t("eyebrow")}
            </p>
            <h2 className="mt-3 font-display text-4xl font-semibold leading-tight text-white md:text-5xl">{t("title")}</h2>
            <p className="mt-3 text-lg text-white/60">{t("sub")}</p>
          </div>
          <a
            href={localePath(locale, "/recommend")}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm text-white transition hover:border-accent hover:text-accent"
          >
            {t("cta")}
            <ArrowUpRightIcon />
          </a>
        </div>
      </Reveal>

      <div className="grid gap-5 md:grid-cols-2">
        {items.map((item, index) => (
          <Reveal key={item.id} delay={(index % 2) * 80}>
            <figure className="flex h-full flex-col rounded-[20px] border border-white/10 bg-white/[0.02] p-6 md:p-7">
              <blockquote dir="auto" className="flex-1 whitespace-pre-wrap text-[15px] leading-7 text-white/75">
                “{item.body}”
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3 border-t border-white/8 pt-5">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.06] font-display text-base font-semibold text-accent"
                  aria-hidden="true"
                >
                  {item.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-white">{item.name}</span>
                  <span className="block truncate text-sm text-white/50">
                    {[item.role, item.company].filter(Boolean).join(" · ") || t(`relationships.${item.relationship}`)}
                  </span>
                </span>
                {item.linkedinUrl ? (
                  <a
                    href={item.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    aria-label={`${item.name} on LinkedIn`}
                    className="shrink-0 rounded-full border border-white/12 p-2 text-white/55 transition hover:border-accent hover:text-accent"
                  >
                    <LinkedInIcon className="h-4 w-4" />
                  </a>
                ) : null}
              </figcaption>
            </figure>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
