import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { loadProducts } from '../utils/csvParser';
import { getColorImage } from '../utils/colorHelper';
import { getLureColorImage, lureColorManifest } from '../utils/lureColorImages';
import { getRecommendedHookForLure } from '../utils/hookRecommendations';
import { isPromoActive, getColorDiscount, getPromoPrice, discountPct, getOffPatternColors } from '../utils/promo';
import { isAjingSize } from '../utils/ajiLine';
import { getProductVideo } from '../utils/productVideos';
import { getProductBadges } from '../utils/productBadges';
import { getLureShapeCategoryLabel } from '../utils/lureShapeCategories';
import { getSkuNote } from '../utils/skuAlerts';
import { getOffPatternSku, isOffPatternExcluded } from '../utils/offPatternSkus';
import { getQueimaColors, getQueimaEntry, getQueimaCombos, queimaPct, getQueimaColorImage, getQueimaSwatch, getQueimaMaxPct } from '../utils/queima';

export default function ProductDetails() {
  const { handle } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [currentVariant, setCurrentVariant] = useState(null);
  const [selecaoQty, setSelecaoQty] = useState(1);
  // Barra fixa de compra no celular: aparece quando o botao principal de
  // "Adicionar" esta fora da tela (a pagina tem varias telas de opcoes).
  const [addRowEl, setAddRowEl] = useState(null);
  const [showStickyBuy, setShowStickyBuy] = useState(false);
  const [offColor, setOffColor] = useState(null);
  // cor da Queima de Estoque escolhida (variacao em promocao do proprio produto)
  const [queimaColor, setQueimaColor] = useState(null);

  const productVideo = getProductVideo(handle);
  const productBadges = getProductBadges(handle);

  useEffect(() => {
    setShowVideo(false);
    setQueimaColor(null);
    setOffColor(null);
    const fetchProduct = async () => {
      try {
        const data = await loadProducts();
        const found = data.find(p => p.id === handle);
        if (found) {
          // Filter out flat color swatch texture images from the product details gallery
          let cleanImages = found.images.filter(img => {
            const urlNoParams = img.split('?')[0];
            const urlFileName = urlNoParams.substring(urlNoParams.lastIndexOf('/') + 1);
            const urlFileNameNoExt = urlFileName.substring(0, urlFileName.lastIndexOf('.'));
            const normalizedName = urlFileNameNoExt.toLowerCase().replace(/[^a-z0-9]/g, "");
            
            const swatchesList = [
              "beijodasombra", "brancoperola", "capimrubi", "chapastel", "chaverde", "cha", 
              "glow", "luzlaranja", "rapadura", "roxoestelar", "rubidourado", "salmaoradiante", 
              "verdeneon", "verdecosmico", "vermelhoholografico", "veudanoite", "amareloneon", 
              "laranjaneon", "pretobrilhante"
            ];
            return !swatchesList.includes(normalizedName);
          });
          
          if (cleanImages.length === 0) cleanImages = [found.images[0]];

          // If real local lure color photos exist for this product, they are the only
          // gallery images used (replaces any Shopify/CDN images from the CSV)
          if (lureColorManifest[found.id]) {
            const localColorImgs = Object.values(lureColorManifest[found.id]).map(relPath => `${import.meta.env.BASE_URL}${relPath}`);
            cleanImages = Array.from(new Set(localColorImgs)).filter(Boolean);
          }

          found.images = cleanImages;
          setProduct(found);

          const initialOptions = {};
          Object.keys(found.options).forEach(optName => {
            initialOptions[optName] = found.options[optName][0];
          });
          setSelectedOptions(initialOptions);
        }
      } catch (error) {
        console.error("Failed to load product", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [handle]);

  useEffect(() => {
    if (product && Object.keys(selectedOptions).length > 0) {
      const selectedColor = selectedOptions['Cor'] || selectedOptions['cor'] || selectedOptions['Color'];
      if (selectedColor && !queimaColor) {
        const lureImgUrl = getLureColorImage(product.id, selectedColor);
        if (lureImgUrl) {
          const imgIndex = product.images.findIndex(i => i === lureImgUrl);
          if (imgIndex !== -1) {
            setActiveImage(imgIndex);
          }
        }
      }

      const normalizeOpt = (str) =>
        str ? str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "") : "";

      const matchOptionValue = (val1, val2) => {
        if (!val1 && !val2) return true;
        if (!val1 || !val2) return false;
        if (val1 === val2) return true;
        return normalizeOpt(val1) === normalizeOpt(val2);
      };

      const optionKeys = Object.keys(product.options);

      // 1. Match exact or normalized option values
      let matchedVariant = product.variants.find(v => {
        let match = true;
        if (optionKeys[0] && !matchOptionValue(v.option1, selectedOptions[optionKeys[0]])) match = false;
        if (optionKeys[1] && !matchOptionValue(v.option2, selectedOptions[optionKeys[1]])) match = false;
        if (optionKeys[2] && !matchOptionValue(v.option3, selectedOptions[optionKeys[2]])) match = false;
        return match;
      });

      // 2. Fallback: match by non-color options (e.g. Tamanho, Quantidade) if color option is flexible
      if (!matchedVariant) {
        matchedVariant = product.variants.find(v => {
          let match = true;
          optionKeys.forEach((key, idx) => {
            if (!key.toLowerCase().includes('cor') && !key.toLowerCase().includes('color')) {
              const vVal = idx === 0 ? v.option1 : idx === 1 ? v.option2 : v.option3;
              const selVal = selectedOptions[key];
              if (vVal && selVal && !matchOptionValue(vVal, selVal)) match = false;
            }
          });
          return match;
        });
      }

      setCurrentVariant(matchedVariant || product.variants[0]);
    }
  }, [selectedOptions, product, queimaColor]);

  useEffect(() => {
    if (!addRowEl || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setShowStickyBuy(!entry.isIntersecting));
    io.observe(addRowEl);
    return () => io.disconnect();
  }, [addRowEl]);

  useEffect(() => {
    document.body.classList.toggle('sticky-buy-on', showStickyBuy);
    return () => document.body.classList.remove('sticky-buy-on');
  }, [showStickyBuy]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <style>{`
          .spinner {
            border: 3px solid rgba(0, 0, 0, 0.05);
            width: 36px;
            height: 36px;
            border-radius: 50%;
            border-left-color: var(--color-brand);
            animation: spin 1s linear infinite;
          }
          @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        `}</style>
        <div className="spinner"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="main-wrap" style={{ textAlign: 'center', padding: '80px 20px' }}>
        <h2>Produto não encontrado</h2>
        <Link to="/" className="btn btn-primary" style={{ marginTop: '20px' }}>Voltar ao Catálogo</Link>
      </div>
    );
  }

  const normalizeOpt2 = (str) =>
    str ? str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "") : "";

  const matchOpt = (a, b) => {
    if (!a && !b) return true;
    if (!a || !b) return false;
    return a === b || normalizeOpt2(a) === normalizeOpt2(b);
  };

  const isColorKey = (k) => k.toLowerCase().includes('cor') || k.toLowerCase().includes('color');

  // Com uma cor da queima escolhida, Tamanho/Quantidade so andam entre as combinacoes da queima.
  const selectQueimaCombo = (optionName, value) => {
    const combos = getQueimaCombos(product.id, queimaColor);
    const want = { Tamanho: selectedOptions['Tamanho'], Quantidade: selectedOptions['Quantidade'], [optionName]: value };
    const hit = combos.find(([t, q]) => matchOpt(t, want.Tamanho) && matchOpt(q, want.Quantidade))
      || combos.find(([t, q]) => matchOpt(optionName === 'Tamanho' ? t : q, value));
    if (!hit) return;
    setSelectedOptions((prev) => ({ ...prev, Tamanho: hit[0], Quantidade: hit[1] }));
  };

  const handleOptionSelect = (optionName, value) => {
    if (queimaColor && !isColorKey(optionName)) {
      selectQueimaCombo(optionName, value);
      return;
    }
    setOffColor(null);
    setQueimaColor(null);
    setSelectedOptions(prev => {
      const nextOptions = { ...prev, [optionName]: value };
      if (!product) return nextOptions;

      const optionKeys = Object.keys(product.options);
      
      // 1. Check if nextOptions forms an exact valid variant
      const exactMatch = product.variants.find(v => {
        const vVals = [v.option1, v.option2, v.option3];
        return optionKeys.every((key, idx) => {
          return matchOpt(vVals[idx], nextOptions[key]);
        });
      });

      if (exactMatch) {
        return nextOptions;
      }

      // 2. If combo is invalid (e.g. 7cm + Kit 5un), find a valid variant matching the clicked option
      const targetColor = nextOptions['Cor'] || nextOptions['cor'] || nextOptions['Color'];
      
      let candidateVariant = product.variants.find(v => {
        const myIdx = optionKeys.indexOf(optionName);
        const vVal = myIdx === 0 ? v.option1 : myIdx === 1 ? v.option2 : v.option3;
        if (!matchOpt(vVal, value)) return false;

        if (targetColor) {
          const colorIdx = optionKeys.findIndex(k => k.toLowerCase().includes('cor') || k.toLowerCase().includes('color'));
          if (colorIdx !== -1) {
            const vColor = colorIdx === 0 ? v.option1 : colorIdx === 1 ? v.option2 : v.option3;
            if (!matchOpt(vColor, targetColor)) return false;
          }
        }
        return true;
      });

      if (!candidateVariant) {
        candidateVariant = product.variants.find(v => {
          const myIdx = optionKeys.indexOf(optionName);
          const vVal = myIdx === 0 ? v.option1 : myIdx === 1 ? v.option2 : v.option3;
          return matchOpt(vVal, value);
        });
      }

      if (candidateVariant) {
        const vVals = [candidateVariant.option1, candidateVariant.option2, candidateVariant.option3];
        optionKeys.forEach((key, idx) => {
          if (vVals[idx]) {
            nextOptions[key] = vVals[idx];
          }
        });
      }

      return nextOptions;
    });
  };

  const handleThumbnailClick = (img, index) => {
    setShowVideo(false);
    setActiveImage(index);
    if (!product) return;

    const colorKey = Object.keys(product.options).find(
      key => key.toLowerCase().includes('cor') || key.toLowerCase().includes('color')
    );
    if (!colorKey) return;

    const matchedColor = product.options[colorKey].find(
      val => getLureColorImage(product.id, val) === img
    );
    if (matchedColor && matchedColor !== selectedOptions[colorKey]) {
      handleOptionSelect(colorKey, matchedColor);
    }
  };

  const isValueAvailable = (optionName, val) => {
    if (!product) return true;
    const optNameLower = optionName.toLowerCase();

    if (queimaColor && !isColorKey(optionName)) {
      const combos = getQueimaCombos(product.id, queimaColor);
      if (optionName === 'Tamanho') return combos.some(([t]) => matchOpt(t, val));
      if (optionName === 'Quantidade') return combos.some(([t, q]) => matchOpt(t, selectedOptions['Tamanho']) && matchOpt(q, val));
    }

    // Tamanho and Cor buttons should ALWAYS be 100% clickable and available
    if (optNameLower.includes('tamanho') || optNameLower.includes('size') || optNameLower.includes('cor') || optNameLower.includes('color')) {
      return true;
    }

    const optionKeys = Object.keys(product.options);
    const myIdx = optionKeys.indexOf(optionName);
    if (myIdx === -1) return true;

    return product.variants.some(v => {
      const vVals = [v.option1, v.option2, v.option3];

      return optionKeys.every((key, idx) => {
        if (idx === myIdx) return matchOpt(vVals[idx], val);

        // Ignore color when checking availability of secondary options (like kit quantity)
        const isKeyColor = key.toLowerCase().includes('cor') || key.toLowerCase().includes('color');
        if (isKeyColor) return true;

        const sel = selectedOptions[key];
        if (!sel) return true;
        return matchOpt(vVals[idx], sel);
      });
    });
  };

  const selectedColorForPromo = selectedOptions['Cor'] || selectedOptions['cor'] || selectedOptions['Color'];
  const queimaEntry = queimaColor
    ? getQueimaEntry(product.id, queimaColor, selectedOptions['Tamanho'], selectedOptions['Quantidade'])
    : null;
  const queimaColors = getQueimaColors(product.id);
  const selectedDiscount = queimaColor
    ? queimaPct(queimaEntry) / 100
    : offColor ? 0.3 : (isPromoActive() ? getColorDiscount(selectedColorForPromo, product.id) : 0);

  const handleQueimaColor = (c) => {
    const next = queimaColor === c ? null : c;
    setOffColor(null);
    setQueimaColor(next);
    if (!next) return;
    // a embalagem atual pode nao existir na queima dessa cor: vai para a mais proxima que existe
    const combos = getQueimaCombos(product.id, next);
    const hit = combos.find(([t, q]) => matchOpt(t, selectedOptions['Tamanho']) && matchOpt(q, selectedOptions['Quantidade']))
      || combos.find(([t]) => matchOpt(t, selectedOptions['Tamanho']))
      || combos[0];
    if (hit) setSelectedOptions((prev) => ({ ...prev, Tamanho: hit[0], Quantidade: hit[1] }));
    setShowVideo(false);
    const url = getQueimaColorImage(product.id, next);
    const idx = url ? product.images.findIndex((i) => i === url) : -1;
    if (idx !== -1) setActiveImage(idx);
  };

  const offExcluded = (c) => isOffPatternExcluded(product.id, c, selectedOptions['Tamanho'], selectedOptions['Quantidade']);

  const handleOffColor = (c) => {
    if (offColor !== c && offExcluded(c)) return;
    const next = offColor === c ? null : c;
    setOffColor(next);
    if (next) {
      setShowVideo(false);
      const url = getLureColorImage(product.id, next);
      const idx = url ? product.images.findIndex((i) => i === url) : -1;
      if (idx !== -1) setActiveImage(idx);
    }
  };

  // cor "fora de padrao" escolhida substitui a cor do seletor no texto enviado
  const optionsWithOff = () => {
    const out = { ...selectedOptions };
    if (queimaColor) {
      const key = Object.keys(product.options).find(isColorKey);
      if (key) out[key] = `${queimaColor} (Queima de Estoque)`;
    } else if (offColor) {
      const key = Object.keys(product.options).find((k) => k.toLowerCase().includes('cor') || k.toLowerCase().includes('color'));
      if (key) out[key] = `${offColor} (Black November -30%)`;
    }
    return out;
  };
  const promoApplies = selectedDiscount > 0;
  const offPatternColors = getOffPatternColors(product.id);
  let rawPrice = currentVariant && currentVariant.price > 0 ? currentVariant.price : null;
  let promoPrice = promoApplies && rawPrice ? getPromoPrice(rawPrice, selectedDiscount) : null;
  if (queimaColor) {
    // preco da queima vem pronto da loja (preco "de" = preco comparativo da loja)
    rawPrice = queimaEntry ? (queimaEntry.de > queimaEntry.price ? queimaEntry.de : queimaEntry.price) : null;
    promoPrice = queimaEntry && queimaEntry.de > queimaEntry.price ? queimaEntry.price : null;
  }

  const formatPrice = (v) => `R$ ${v.toFixed(2).replace('.', ',')}`;
  const displayPrice = rawPrice ? formatPrice(rawPrice) : 'Consulte Preço';

  // SKU so vale se a variacao encontrada tem mesmo a cor escolhida (cor sem variacao
  // real ou cor 'fora de padrao' nunca herda o SKU de outra cor).
  const skuForSelection = () => {
    if (queimaColor) return queimaEntry ? queimaEntry.sku : null;
    if (!currentVariant || !currentVariant.sku) return null;
    const colorKey = Object.keys(product.options).find((k) => k.toLowerCase().includes('cor') || k.toLowerCase().includes('color'));
    if (!colorKey) return currentVariant.sku;
    if (offColor) return getOffPatternSku(product.id, offColor, selectedOptions['Tamanho'], selectedOptions['Quantidade']);
    const idx = Object.keys(product.options).indexOf(colorKey);
    const vColor = idx === 0 ? currentVariant.option1 : idx === 1 ? currentVariant.option2 : currentVariant.option3;
    return normalizeOpt2(vColor) === normalizeOpt2(selectedOptions[colorKey]) ? currentVariant.sku : null;
  };

  const getWhatsAppLink = () => {
    const selectedOptionsStr = Object.entries(optionsWithOff())
      .map(([key, val]) => `${key}: ${val}`)
      .join(', ');
    const text = `Olá! Gostaria de saber mais sobre a isca: ${product.title}${selectedOptionsStr ? ` (${selectedOptionsStr})` : ''}`;
    return `https://wa.me/5511941900602?text=${encodeURIComponent(text)}`;
  };

  const canAddToSelecao = queimaColor ? !!queimaEntry : currentVariant && currentVariant.price > 0;

  const handleAddToSelecao = () => {
    if (!window.MinhaSelecao || !canAddToSelecao) return;
    const sku = skuForSelection();
    const note = getSkuNote(sku);
    const variant = Object.entries(optionsWithOff()).map(([k, v]) => `${k}: ${v}`).join(', ') + (note ? ` ${note}` : '');
    window.MinhaSelecao.addItem({
      catalog: 'iscas',
      productId: product.id,
      name: product.title,
      sku,
      variant,
      qty: selecaoQty,
      // na promocao (Black November etc.) a lista recebe o preco com desconto
      unitPrice: queimaEntry ? queimaEntry.price : (promoPrice || currentVariant.price),
    });
    setSelecaoQty(1);
  };

  const buildSpecs = () => {
    if (!product) return [];
    
    const specs = [];
    const descLower = (product.description || '').toLowerCase();
    const titleLower = (product.title || '').toLowerCase();
    const fullText = `${titleLower} ${descLower}`;

    // 1. Categoria & Marca
    specs.push({ label: 'Categoria', value: getLureShapeCategoryLabel(product) || 'Iscas Artificiais' });
    specs.push({ label: 'Fabricante', value: product.vendor || 'Chumbada Oficial' });

    // 2. Código SKU (se houver variação ativa)
    if (skuForSelection()) {
      specs.push({ label: 'SKU / Código', value: skuForSelection() });
    }

    // 3. Opções dinâmicas ativas (Cor, Tamanho, Quantidade, etc.)
    const optionKeys = Object.keys(product.options);
    const shownOptions = optionsWithOff();
    optionKeys.forEach(key => {
      const val = shownOptions[key];
      if (val) {
        specs.push({ label: key, value: val });
      }
    });

    // 4. Peso (se houver no produto ou variação)
    if (currentVariant?.grams > 0) {
      specs.push({ label: 'Peso Unitário', value: `${currentVariant.grams}g` });
    }

    // 5. Flutuabilidade / Ação
    if (fullText.includes('floating') || fullText.includes('flutuante') || fullText.includes('flutuabilidade')) {
      specs.push({ label: 'Ação / Flutuabilidade', value: 'Floating (Flutuante na Água)' });
    } else if (fullText.includes('sinking') || fullText.includes('afunda')) {
      specs.push({ label: 'Ação / Flutuabilidade', value: 'Sinking (Subsuperfície / Fundo)' });
    } else if (fullText.includes('jig head') || fullText.includes('jig')) {
      specs.push({ label: 'Ação / Flutuabilidade', value: 'Trabalho no Fundo / Meia Água' });
    } else if (fullText.includes('superfície') || fullText.includes('superficie')) {
      specs.push({ label: 'Ação / Flutuabilidade', value: 'Superfície Explosiva' });
    } else {
      specs.push({ label: 'Ação / Flutuabilidade', value: 'Ação Meia Água / Fundo' });
    }

    // 7. Modalidades e Técnicas Recomendadas
    const tecnicas = [];
    if (fullText.includes('ned rig')) tecnicas.push('Ned Rig');
    if (fullText.includes('drop shot') || fullText.includes('down shot') || fullText.includes('dropshot')) tecnicas.push('Drop / Down Shot');
    if (fullText.includes('two bait') || fullText.includes('twobait')) tecnicas.push('Two Bait');
    if (fullText.includes('ajing') || fullText.includes('ultralight') || fullText.includes('finesse')) tecnicas.push('Pesca Finesse / UL');
    if (fullText.includes('flipping')) tecnicas.push('Flipping');
    if (fullText.includes('trailer')) tecnicas.push('Trailer Bait');
    if (fullText.includes('pesqueiro') || fullText.includes('pesqueiros')) tecnicas.push('Pescaria de Pesqueiro');
    if (tecnicas.length > 0) {
      specs.push({ label: 'Técnica Indicada', value: tecnicas.join(', ') });
    }

    // 8. Anzol Ideal / Recomendado
    const selectedSizeVal = selectedOptions['Tamanho'] || selectedOptions['tamanho'] || selectedOptions['Size'] || selectedOptions['size'];
    const hookRec = getRecommendedHookForLure(product.title, selectedSizeVal);
    if (hookRec) {
      specs.push({ label: 'Anzol Ideal / Recomendado', value: hookRec });
    } else {
      const montagens = [];
      if (fullText.includes('jig head 90') || fullText.includes('jig head comum') || fullText.includes('jig head')) montagens.push('Jig Head 90°');
      if (fullText.includes('offset ewg') || fullText.includes('anzol offset') || fullText.includes('offset')) montagens.push('Anzol Offset EWG');
      if (fullText.includes('articulado')) montagens.push('Jig Head / Offset Articulado');
      if (montagens.length > 0) {
        specs.push({ label: 'Montagem Compatível', value: montagens.join(', ') });
      }
    }

    // 9. Espécies Alvo (Target Species)
    const speciesMap = [
      { key: 'tucunaré', label: 'Tucunaré' },
      { key: 'tucunare', label: 'Tucunaré' },
      { key: 'robalo', label: 'Robalo' },
      { key: 'traíra', label: 'Traíra' },
      { key: 'traira', label: 'Traíra' },
      { key: 'dourado', label: 'Dourado' },
      { key: 'black bass', label: 'Black Bass' },
      { key: 'bass', label: 'Black Bass' },
      { key: 'xaréu', label: 'Xaréu' },
      { key: 'xareu', label: 'Xaréu' },
      { key: 'tarpon', label: 'Tarpon' },
      { key: 'camurupim', label: 'Camurupim' },
      { key: 'tambaqui', label: 'Tambaqui' },
      { key: 'tambacu', label: 'Tambacu' },
      { key: 'pacu', label: 'Pacu' },
      { key: 'garoupa', label: 'Garoupa' },
      { key: 'cherne', label: 'Cherne' },
      { key: 'mero', label: 'Mero' },
      { key: 'tilápia', label: 'Tilápia' },
      { key: 'tilapia', label: 'Tilápia' },
      { key: 'pampo', label: 'Pampo' },
    ];
    const speciesFound = new Set();
    speciesMap.forEach(s => {
      if (fullText.includes(s.key)) {
        speciesFound.add(s.label);
      }
    });

    if (speciesFound.size > 0) {
      specs.push({ label: 'Espécies Alvo', value: Array.from(speciesFound).join(', ') });
    } else {
      specs.push({ label: 'Espécies Alvo', value: 'Peixes Predadores de Água Doce e Salgada' });
    }

    // 10. Status / Disponibilidade
    specs.push({ label: 'Disponibilidade', value: 'Em Estoque (Pronta Entrega)' });

    // Pincho Jig de Treino não é isca: tira as especificações de isca (ação, espécies, técnica, anzol)
    if (product.id === 'pincho-jig-de-treino') {
      const fora = ['Ação / Flutuabilidade', 'Espécies Alvo', 'Técnica Indicada', 'Anzol Ideal / Recomendado', 'Montagem Compatível'];
      return specs
        .filter((s) => !fora.includes(s.label))
        .map((s) => (s.label === 'Categoria' ? { ...s, value: 'Acessório de Treino' } : s));
    }

    return specs;
  };

  return (
    <div className="view-fade">
      <main className="main-wrap detail-view">
        {/* Breadcrumb nav */}
        <nav className="breadcrumb" aria-label="Navegação de trilha">
          <Link to="/">Home</Link>
          <span className="breadcrumb-separator">/</span>
          <Link to="/" onClick={() => {}}>{getLureShapeCategoryLabel(product) || 'Iscas'}</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current" aria-current="page">{product.title}</span>
        </nav>

        <div className="detail-grid">
          {/* Left Column: Gallery */}
          <section className="detail-gallery" aria-label="Imagens do Produto">
            <div className="gallery-main" id="gallery-main-container">
              {showVideo && productVideo ? (
                <div className="gallery-video-wrapper">
                  <video src={productVideo} controls autoPlay muted playsInline />
                </div>
              ) : product.images.length > 0 ? (
                <img id="main-product-img" src={product.images[activeImage]} alt={product.title} />
              ) : (
                <div className="pd-no-img">Sem imagem</div>
              )}
            </div>

            {(product.images.length > 1 || productVideo) && (
              <div className="gallery-thumbs" id="gallery-thumbs">
                {productVideo && (
                  <button
                    className={`thumb-btn thumb-video-btn ${showVideo ? 'active' : ''}`}
                    onClick={() => setShowVideo(true)}
                    type="button"
                    aria-label="Ver vídeo do produto"
                  >
                    <img src={product.images[0]} alt="Vídeo do produto" onError={(e) => { e.target.src = `${import.meta.env.BASE_URL}logo.png`; }} />
                    <span className="play-icon-overlay">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </button>
                )}
                {product.images.map((img, i) => (
                  <button
                    key={i}
                    className={`thumb-btn ${!showVideo && i === activeImage ? 'active' : ''}`}
                    onClick={() => handleThumbnailClick(img, i)}
                    type="button"
                    aria-label={`Ver imagem ${i + 1}`}
                  >
                    <img src={img} alt={`Miniatura ${i + 1}`} onError={(e) => { e.target.src = `${import.meta.env.BASE_URL}logo.png`; }} />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Right Column: Info & Details */}
          <section className="detail-info" aria-label="Informações do Produto">
            <div className="info-header">
              <span className="info-cat">{getLureShapeCategoryLabel(product) || 'Iscas'}</span>
              <h1 className="info-title">{product.title}</h1>

              {productBadges.length > 0 && (
                <div className="info-extra-badges">
                  {productBadges.map(badge => (
                    <span key={badge} className="info-extra-badge">{badge}</span>
                  ))}
                </div>
              )}

              <div className="info-price-wrapper">
                {promoPrice ? (
                  <>
                    <span className="info-price-old">{formatPrice(rawPrice)}</span>
                    <span className="info-price info-price-promo">{formatPrice(promoPrice)}</span>
                    <span className="info-promo-badge">-{discountPct(selectedDiscount)}%</span>
                  </>
                ) : (
                  <span className="info-price">{displayPrice}</span>
                )}
              </div>
            </div>

            {/* Options Selector Grid */}
            {Object.keys(product.options).map(optionName => {
              const values = product.options[optionName];
              if (!values || values.length === 0) return null;
              const isColor = optionName.toLowerCase().includes('cor') || optionName.toLowerCase().includes('color');

              return (
                <div key={optionName} className="info-section">
                  <h2 className="info-section-title">
                    {optionName}: <span className="info-section-value">{isColor && queimaColor ? `${queimaColor} (Queima de Estoque)` : selectedOptions[optionName]}</span>
                  </h2>

                  {isColor ? (
                    <div className="swatches-selector" role="radiogroup" aria-label={`Seleção de ${optionName}`}>
                      {values.map(val => {
                        const imgUrl = getColorImage(val);
                        const available = isValueAvailable(optionName, val);
                        const valDiscount = isPromoActive() ? getColorDiscount(val, product.id) : 0;
                        const isPromo = valDiscount > 0;
                        const label = available
                          ? (isPromo ? `${val} — ${discountPct(valDiscount)}% OFF` : val)
                          : `${val} — Indisponível nesta combinação`;
                        return (
                          <button
                            key={val}
                            className={`swatch-btn ${selectedOptions[optionName] === val && !queimaColor ? 'active' : ''} ${!available ? 'unavailable' : ''} ${isPromo ? 'swatch-btn-promo' : ''}`}
                            style={imgUrl ? { backgroundImage: `url("${encodeURI(imgUrl)}")` } : { backgroundColor: '#e2e8f0' }}
                            onClick={() => available && handleOptionSelect(optionName, val)}
                            title={label}
                            type="button"
                            role="radio"
                            aria-checked={selectedOptions[optionName] === val && !queimaColor ? 'true' : 'false'}
                            aria-disabled={!available}
                          >
                            {isPromo && <span className="swatch-promo-tag">-{discountPct(valDiscount)}%</span>}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="vars-selector" role="radiogroup" aria-label={`Seleção de ${optionName}`}>
                      {values.map(val => {
                        const available = isValueAvailable(optionName, val);
                        const isSizeOption = optionName.toLowerCase().includes('tamanho');
                        const isAjing = isSizeOption && isAjingSize(val);
                        const label = isAjing ? `${val} — ideal para Ajing (finesse)` : val;
                        return (
                          <button
                            key={val}
                            className={`var-btn ${selectedOptions[optionName] === val ? 'active' : ''} ${!available ? 'unavailable' : ''}`}
                            onClick={() => available && handleOptionSelect(optionName, val)}
                            type="button"
                            role="radio"
                            aria-checked={selectedOptions[optionName] === val ? 'true' : 'false'}
                            aria-disabled={!available}
                            title={available ? label : `${val} — Indisponível nesta combinação`}
                          >
                            <span className="var-name">{val}</span>
                            {isAjing && <span className="var-ajing-tag">Ajing</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Black November: cores fora de padrao / inativas (30% OFF), fora do seletor de 13 cores */}
            {offPatternColors.length > 0 && (
              <div className="info-section bn-offpattern">
                <h2 className="info-section-title">
                  Black November — cores fora de padrão <span className="bn-offpattern-pct">-30%</span>
                </h2>
                <div className="bn-offpattern-chips">
                  {offPatternColors.map((c) => {
                    const img = getColorImage(c);
                    const excluded = offExcluded(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        className={`bn-offpattern-chip${offColor === c ? ' active' : ''}`}
                        title={excluded ? `${c} — indisponível nesta embalagem` : `${c} — 30% OFF`}
                        aria-pressed={offColor === c}
                        aria-disabled={excluded}
                        style={excluded ? { opacity: 0.35, cursor: 'not-allowed', textDecoration: 'line-through' } : undefined}
                        onClick={() => handleOffColor(c)}
                      >
                        <span
                          className="bn-offpattern-dot"
                          style={img ? { backgroundImage: `url("${encodeURI(img)}")` } : undefined}
                        />
                        {c}
                      </button>
                    );
                  })}
                </div>
                <p className="bn-offpattern-note">
                  {rawPrice ? `${formatPrice(getPromoPrice(rawPrice, 0.3))} (de ${formatPrice(rawPrice)}) nessas cores. ` : ''}
                  Disponibilidade limitada ao estoque — confirme a cor pelo WhatsApp.
                </p>
              </div>
            )}

            {/* Queima de Estoque: cores da queima como variacao deste produto, com preco proprio */}
            {offPatternColors.length === 0 && queimaColors.length > 0 && (
              <div className="info-section queima-section">
                <h2 className="info-section-title">
                  Queima de Estoque <span className="queima-pct">até -{getQueimaMaxPct(product.id)}%</span>
                </h2>
                <div className="queima-chips" role="radiogroup" aria-label="Cores da Queima de Estoque">
                  {queimaColors.map((c) => {
                    const img = getQueimaSwatch(product.id, c);
                    return (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        className={`queima-chip${queimaColor === c ? ' active' : ''}`}
                        title={`${c} — Queima de Estoque`}
                        aria-checked={queimaColor === c ? 'true' : 'false'}
                        onClick={() => handleQueimaColor(c)}
                      >
                        <span
                          className="queima-dot"
                          style={img ? { backgroundImage: `url("${encodeURI(img)}")` } : undefined}
                        />
                        {c}
                      </button>
                    );
                  })}
                </div>
                <p className="queima-note">
                  {queimaColor
                    ? 'Só aparecem as embalagens que estão na queima nesta cor. '
                    : 'Escolha uma cor para ver as embalagens e o preço da queima. '}
                  Disponibilidade limitada ao estoque.
                </p>
              </div>
            )}

            {/* CTA Actions: a acao principal (Minha Selecao) vem primeiro e em destaque */}
            <div className="detail-actions">
              <div className="selecao-add-row" ref={setAddRowEl}>
                <div className="selecao-qty-stepper">
                  <button type="button" onClick={() => setSelecaoQty((q) => Math.max(1, q - 1))} aria-label="Diminuir quantidade">−</button>
                  <span>{selecaoQty}</span>
                  <button type="button" onClick={() => setSelecaoQty((q) => q + 1)} aria-label="Aumentar quantidade">+</button>
                </div>
                <button
                  type="button"
                  className="btn btn-selecao"
                  disabled={!canAddToSelecao}
                  onClick={handleAddToSelecao}
                >
                  Adicionar à Minha Seleção
                </button>
              </div>

              <button
                className="btn btn-whatsapp-outline"
                onClick={() => window.open(getWhatsAppLink(), '_blank', 'noopener noreferrer')}
                type="button"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                  <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.513 2.262 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.458L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436.002 9.858-4.417 9.86-9.86.001-2.638-1.024-5.117-2.884-6.979C16.59 1.905 14.113.882 11.48.882c-5.441 0-9.863 4.42-9.865 9.861 0 1.682.454 3.32 1.317 4.757l-.988 3.605 3.702-.971zm11.367-7.252c-.3-.149-1.777-.875-2.05-.974-.274-.1-.474-.149-.674.15-.2.299-.774.974-.949 1.173-.174.199-.349.224-.648.075-.3-.15-1.263-.465-2.403-1.482-.888-.793-1.488-1.77-1.663-2.069-.175-.299-.019-.461.13-.61.135-.134.3-.349.449-.523.149-.174.199-.299.299-.498.1-.2.05-.374-.025-.523-.075-.15-.674-1.62-.924-2.22-.243-.585-.49-.507-.674-.516-.174-.008-.374-.01-.574-.01-.2 0-.524.075-.798.374-.274.299-1.048 1.022-1.048 2.492 0 1.47 1.073 2.89 1.223 3.089.15.2 2.11 3.22 5.111 4.516.713.308 1.27.493 1.704.63.716.228 1.368.196 1.883.119.574-.085 1.777-.726 2.025-1.42.249-.696.249-1.293.174-1.418-.075-.125-.274-.199-.573-.349z"/>
                </svg>
                Solicitar via WhatsApp
              </button>

              <div className="action-links">
                <a href="https://chumbadas.com.br" target="_blank" rel="noopener noreferrer">
                  Comprar no site ↗
                </a>
                <Link to="/">← Voltar ao catálogo</Link>
              </div>
            </div>

            {/* Barra fixa de compra (so no celular, via CSS). Vai por portal para o
                body: o .view-fade tem transform e prenderia o position:fixed. */}
            {createPortal(<div className={`sticky-buy${showStickyBuy ? ' is-visible' : ''}`} aria-hidden={!showStickyBuy}>
              <div className="sticky-buy-price">
                {promoPrice ? (
                  <>
                    <span className="sticky-buy-old">{formatPrice(rawPrice)}</span>
                    <strong>{formatPrice(promoPrice)}</strong>
                  </>
                ) : (
                  <strong>{displayPrice}</strong>
                )}
              </div>
              <div className="selecao-qty-stepper">
                <button type="button" tabIndex={showStickyBuy ? 0 : -1} onClick={() => setSelecaoQty((q) => Math.max(1, q - 1))} aria-label="Diminuir quantidade">−</button>
                <span>{selecaoQty}</span>
                <button type="button" tabIndex={showStickyBuy ? 0 : -1} onClick={() => setSelecaoQty((q) => q + 1)} aria-label="Aumentar quantidade">+</button>
              </div>
              <button
                type="button"
                className="btn btn-selecao sticky-buy-btn"
                tabIndex={showStickyBuy ? 0 : -1}
                disabled={!canAddToSelecao}
                onClick={handleAddToSelecao}
              >
                Adicionar
              </button>
            </div>, document.body)}

            {/* Technical Specs */}
            <div className="info-section">
              <h2 className="info-section-title">Especificações Técnicas</h2>
              <table className="specs-table">
                <tbody>
                  {buildSpecs().map((spec, i) => (
                    <tr key={i}>
                      <td className="specs-label">{spec.label}</td>
                      <td className="specs-val">{spec.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Description */}
            {product.description && (
              <div className="info-section">
                <h2 className="info-section-title">Descrição</h2>
                <div className="info-desc" dangerouslySetInnerHTML={{ __html: product.description }} />
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
