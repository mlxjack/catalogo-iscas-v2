import React from 'react';
import { Link } from 'react-router-dom';
import { getColorImage } from '../utils/colorHelper';
import { getVariedCoverImage } from '../utils/lureColorImages';
import { isPromoActive, getColorDiscount, getProductMaxDiscount, discountPct } from '../utils/promo';
import { getLureShapeCategoryLabel } from '../utils/lureShapeCategories';
import { getQueimaMaxPct } from '../utils/queima';

export default function ProductCard({ product }) {
  const mainImage = getVariedCoverImage(product) || product.images[0] || `${import.meta.env.BASE_URL}logo.png`;

  // Format price
  const priceDisplay = product.minPrice > 0
    ? `R$ ${product.minPrice.toFixed(2).replace('.', ',')}`
    : 'Consulte';

  const promoActive = isPromoActive();
  const productColors = product.options['Cor'] || [];
  const isPromoColor = (c) => getColorDiscount(c, product.id) > 0;
  const maxDiscount = getProductMaxDiscount(product.id, productColors);
  const hasPromoColor = promoActive && maxDiscount > 0;
  // Queima de Estoque: cores da queima ficam dentro da pagina do produto
  const queimaMax = getQueimaMaxPct(product.id);

  // A previa do card mostra so as 8 primeiras cores; durante a promocao,
  // as cores com desconto vem primeiro pra nao ficarem escondidas no "+N".
  const previewColors = promoActive
    ? [...productColors.filter(isPromoColor), ...productColors.filter((c) => !isPromoColor(c))]
    : productColors;

  return (
    <article className="product-card">
      <div className="product-card-media">
        {queimaMax > 0 ? (
          <span className="product-card-promo-ribbon">Queima até -{queimaMax}%</span>
        ) : hasPromoColor && (
          <span className="product-card-promo-ribbon">{maxDiscount >= 0.3 ? `até -${discountPct(maxDiscount)}%` : `-${discountPct(maxDiscount)}%`}</span>
        )}
        <Link to={`/product/${product.id}`}>
          <img
            src={mainImage}
            alt={product.title}
            loading="lazy"
            onError={(e) => { e.target.src = `${import.meta.env.BASE_URL}logo.png`; }}
          />
        </Link>
      </div>
      
      <div className="product-card-content">
        <span className="product-card-cat">{getLureShapeCategoryLabel(product) || 'Iscas'}</span>
        <h3 className="product-card-title">
          <Link to={`/product/${product.id}`}>
            {product.title}
          </Link>
        </h3>
        
        {/* Color swatches preview inside card */}
        {product.options['Cor'] && product.options['Cor'].length > 0 && (
          <div className="product-card-previews">
            <div className="card-swatches" aria-label="Cores disponíveis">
              {previewColors.slice(0, 8).map(color => {
                const imgUrl = getColorImage(color);
                const isPromo = promoActive && isPromoColor(color);
                return (
                  <span
                    key={color}
                    className={`card-swatch${isPromo ? ' card-swatch-promo' : ''}`}
                    style={imgUrl ? { backgroundImage: `url("${encodeURI(imgUrl)}")` } : { backgroundColor: '#e2e8f0' }}
                    title={isPromo ? `${color} — ${discountPct(getColorDiscount(color, product.id))}% OFF` : color}
                  />
                );
              })}
              {product.options['Cor'].length > 8 && (
                <span className="card-vars-count" style={{ fontSize: '10px', marginLeft: '4px' }}>
                  +{product.options['Cor'].length - 8}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="product-card-footer">
          <span className="product-card-price">{priceDisplay}</span>
          <Link to={`/product/${product.id}`} className="product-card-action">
            Ver Detalhes
          </Link>
        </div>
      </div>
    </article>
  );
}
