import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {getTranslations, setRequestLocale} from "next-intl/server";
import {RecommendForm} from "@/components/cv/RecommendForm";
import {isLocale, localePath} from "@/i18n/routing";
import {turnstileSiteKey} from "@/lib/blog-request";
import {buildPageMetadata} from "@/lib/seo";
import {LINKEDIN_URL, PERSON_NAME} from "@/lib/site";

type Props = {params: Promise<{locale: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({locale, namespace: "recommend"});
  return buildPageMetadata({
    locale,
    path: "/recommend",
    title: `${t("title")} — ${PERSON_NAME}`,
    description: t("subtitle"),
    localized: true,
    // A form has nothing to rank for, and the CV should be what search engines show.
    noindex: true
  });
}

export default async function RecommendPage({params}: Props) {
  const {locale} = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("recommend");

  return (
    <main className="container-page py-12 md:py-16">
      <div className="mx-auto max-w-2xl fade-up">
        <a href={localePath(locale)} className="text-sm text-white/45 transition hover:text-accent">
          ← {PERSON_NAME}
        </a>
        <h1 className="mt-6 font-display text-4xl font-semibold leading-tight text-white md:text-5xl">{t("title")}</h1>
        <p className="mt-4 text-lg leading-8 text-white/60">{t("subtitle")}</p>
        <div className="mt-9">
          <RecommendForm locale={locale} turnstileSiteKey={turnstileSiteKey()} linkedinUrl={LINKEDIN_URL} />
        </div>
      </div>
    </main>
  );
}
