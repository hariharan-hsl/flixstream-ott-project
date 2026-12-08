import { ProviderBrandMarks } from "./ProvidersSection";

const PageHero = ({ image, accent = "#e50914", children }) => (
  <header
    className="page__hero"
    style={{ "--hero-image": `url("${image || ""}")`, "--hero-accent": accent }}
  >
    <div className="page__hero-art" aria-hidden="true" />
    <div className="page__hero-content">
      {children}
      <ProviderBrandMarks />
    </div>
  </header>
);

export default PageHero;
