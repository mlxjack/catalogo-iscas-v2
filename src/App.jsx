import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import Catalog from './pages/Catalog';
import ProductDetails from './pages/ProductDetails';
import { isPromoActive, isCustomerDayActive, isBlackNovemberActive, CUSTOMER_DAY_BANNER } from './utils/promo';
import './index.css';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PromoBanner() {
  // Reavalia a cada minuto para trocar sozinho de banner nas viradas de
  // janela (ex.: Dia do Cliente encerrando a meia-noite), sem precisar
  // de reload da pagina.
  const [, forceTick] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    const id = setInterval(() => forceTick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, []);

  // Na Black November o carrossel de banners (public/black-november/bn.js) assume o topo da home.
  if (isBlackNovemberActive()) return null;

  if (isCustomerDayActive()) {
    return (
      <div className="promo-banner">
        <img
          src={`${import.meta.env.BASE_URL}${CUSTOMER_DAY_BANNER}`}
          alt="Dia do Cliente — Frete Grátis, somente 15/09 até 23h59"
          className="promo-banner-img"
        />
      </div>
    );
  }

  if (!isPromoActive()) return null;

  // Fora da home (pagina de produto) o banner grande empurrava o produto para
  // baixo da dobra: ali vira uma faixa fina com a mesma informacao.
  if (pathname !== '/') {
    return (
      <div className="promo-strip" role="note">
        <span className="promo-strip-tag">12% OFF</span>
        <span>
          nas cores <span className="promo-strip-colors">Chá, Rapadura, Roxo Estelar e Preto Brilhante</span> até 31/12
        </span>
      </div>
    );
  }

  return (
    <div className="promo-banner">
      <img
        src={`${import.meta.env.BASE_URL}promo/promocao-cores-dezembro-2026.webp`}
        alt="Promoção das Cores — 12% OFF nas cores selecionadas: Chá, Rapadura, Roxo Estelar e Preto Brilhante. Válido durante dezembro"
        className="promo-banner-img"
      />
    </div>
  );
}

function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <div className="app">
        <header className="main-header">
          <div className="header-container">
            <Link to="/" className="logo-link">
              <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Chumbada Oficial Logo" className="brand-logo" />
            </Link>
            
            <nav className="nav-menu" aria-label="Navegação Principal">
              <Link to="/" className="nav-item active">Produtos</Link>
              <a href="https://chumbadas.com.br" target="_blank" rel="noopener noreferrer" className="nav-item btn-nav">Site Oficial</a>
            </nav>
          </div>
        </header>

        <PromoBanner />

        <main className="app-container">
          <Routes>
            <Route path="/" element={<Catalog />} />
            <Route path="/product/:handle" element={<ProductDetails />} />
          </Routes>
        </main>
        
        <footer className="main-footer">
          <div className="footer-container">
            <div className="footer-brand">
              <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Chumbada Oficial Logo" className="footer-logo" style={{ height: '38px', width: 'auto', backgroundColor: '#ffffff', padding: '2px', borderRadius: '6px' }} />
              <p className="footer-desc">Catálogo de referência oficial para revendedores, parceiros e entusiastas da pesca esportiva de alta performance.</p>
            </div>
            
            <div className="footer-links">
              <h4 className="footer-title">Links Úteis</h4>
              <ul>
                <li><a href="https://chumbadas.com.br" target="_blank" rel="noopener noreferrer">Loja Oficial</a></li>
                <li><a href="https://www.instagram.com/chumbadaoficial/" target="_blank" rel="noopener noreferrer">Instagram</a></li>
                <li><a href="https://wa.me/5511941900602" target="_blank" rel="noopener noreferrer">WhatsApp Suporte</a></li>
              </ul>
            </div>
            
            <div className="footer-bottom">
              <p>&copy; 2026 Chumbada Oficial. Todos os direitos reservados. Design premium e esportivo.</p>
            </div>
          </div>
        </footer>
      </div>
    </HashRouter>
  );
}

export default App;
