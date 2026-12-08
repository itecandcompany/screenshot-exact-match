import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, ImagePlus, MessageCircle, Package, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageIntro } from "@/components/agency";
import { seo, site } from "@/content/site";

const categories = [
  {
    title: "Promotional Posters",
    description: "Custom designs for offers, announcements, launches and everyday business promotions.",
    detail: "Single designs and coordinated poster sets",
  },
  {
    title: "Social Media Creative",
    description: "Branded graphics and supporting copy prepared for your social media channels.",
    detail: "Feed posts, story graphics and content sets",
  },
  {
    title: "Product Advertising",
    description: "Clear, polished creative that puts your products, services and offers in focus.",
    detail: "Product features, launches and special offers",
  },
  {
    title: "Campaign Packages",
    description: "A connected set of creative assets built around one business objective.",
    detail: "Campaign concepts and multi-format creative",
  },
];

export const Route = createFileRoute("/products/")({
  head: () => seo(
    "Creative Products",
    "Explore advertising design products and creative packages for small businesses from NEXTDOOR ADS.",
  ),
  component: Products,
});

function Products() {
  const whatsapp = /^\\d{8,15}$/.test(site.whatsapp)
    ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hello NEXTDOOR ADS, I'd like to order a creative product for my business.")}`
    : undefined;

  return (
    <>
      <PageIntro
        label="The creative catalogue"
        title="Creative Products for Growing Businesses."
        copy="Explore the types of advertising creative you can order from NEXTDOOR ADS. Our individual design previews and product listings are being prepared for the catalogue."
      />
      <section className="section">
        <div className="container">
          <div className="grid lg:grid-cols-[1fr_1fr] gap-10 items-start">
            <div>
              <div className="eyebrow">Made around your business</div>
              <h2 className="section-title">The right creative for your next move.</h2>
              <p className="section-copy mt-5 max-w-xl">
                Choose the kind of creative you need. We will learn about your business, confirm the scope and provide a quotation before work begins.
              </p>
              <div className="flex flex-wrap gap-3 mt-7">
                <Button asChild variant="forest">
                  <Link to="/contact">Request a quote <ArrowUpRight /></Link>
                </Button>
                {whatsapp && (
                  <Button asChild variant="outline">
                    <a href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp us</a>
                  </Button>
                )}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-secondary p-7">
              <div className="flex items-center gap-3">
                <div className="rounded-md bg-background p-3"><ImagePlus className="text-primary" /></div>
                <div>
                  <p className="font-semibold">Catalogue previews coming next</p>
                  <p className="text-sm text-muted-foreground mt-1">Real NEXTDOOR ADS artwork will appear here.</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground leading-6 mt-5">
                We are preparing the product gallery using original designs. Prices and delivery details will be shown only after each product has been confirmed.
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-5 mt-14">
            {categories.map((category, index) => (
              <article key={category.title} className="rounded-lg border border-border p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">0{index + 1}</span>
                  <Package className="text-primary" size={20} />
                </div>
                <h3 className="text-xl font-bold mt-7">{category.title}</h3>
                <p className="section-copy text-sm mt-3">{category.description}</p>
                <p className="text-xs font-semibold mt-5">{category.detail}</p>
                <Button asChild variant="outline" className="mt-6">
                  <Link to="/contact" search={{ service: "creative-advertising-design" }}>
                    Enquire about this <ArrowUpRight />
                  </Link>
                </Button>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="section dark-band">
        <div className="container grid md:grid-cols-[1fr_auto] gap-8 items-center">
          <div>
            <div className="eyebrow text-lime">Need something more tailored?</div>
            <h2 className="section-title">Let's build the right creative for your business.</h2>
            <p className="section-copy mt-4 max-w-2xl">Tell us what you are promoting, who you want to reach and what action you want customers to take.</p>
          </div>
          <Button asChild variant="agency"><Link to="/contact">Start an enquiry <ArrowUpRight /></Link></Button>
        </div>
      </section>
    </>
  );
}
