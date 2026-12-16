import { useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { CatalogPage } from './components/CatalogPage';
import { DocumentDetailPage } from './components/DocumentDetailPage';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { UserWorkspace } from './components/UserWorkspace';
import { AuthProvider } from './context/AuthContext';
import type { AppView, DocumentType } from './types/repository';

function RepositoryApp() {
  const [view, setView] = useState<AppView>('home');
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [catalogQuery, setCatalogQuery] = useState<string>('');
  const [catalogType, setCatalogType] = useState<DocumentType | ''>('');
  const [catalogSubject, setCatalogSubject] = useState<string>('');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'login' | 'register' | 'claim'>('login');

  const navigateTo = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchFromHome = (query: string, type: DocumentType | '' = '') => {
    setCatalogQuery(query);
    setCatalogType(type);
    setCatalogSubject('');
    navigateTo('catalog');
  };

  const handleSelectType = (type: DocumentType) => {
    setCatalogQuery('');
    setCatalogType(type);
    setCatalogSubject('');
    navigateTo('catalog');
  };

  const handleSelectSubject = (subjectId: string) => {
    setCatalogQuery('');
    setCatalogType('');
    setCatalogSubject(subjectId);
    navigateTo('catalog');
  };

  const handleOpenDetail = (id: string) => {
    setSelectedDocId(id);
    navigateTo('detail');
  };

  const handleOpenAuth = (tab: 'login' | 'register' | 'claim' = 'login') => {
    setAuthInitialTab(tab);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        currentView={view}
        onNavigate={(next) => {
          if (next === 'catalog') {
            setCatalogQuery('');
            setCatalogType('');
            setCatalogSubject('');
          }
          navigateTo(next);
        }}
        onOpenAuth={handleOpenAuth}
      />

      <main className="flex-1">
        {view === 'home' ? (
          <HomePage
            onSearch={handleSearchFromHome}
            onSelectType={handleSelectType}
            onOpenDetail={handleOpenDetail}
            onNavigate={navigateTo}
          />
        ) : null}

        {view === 'catalog' ? (
          <CatalogPage
            initialQuery={catalogQuery}
            initialType={catalogType}
            initialSubject={catalogSubject}
            onOpenDetail={handleOpenDetail}
            onOpenAuth={() => handleOpenAuth('login')}
          />
        ) : null}

        {view === 'detail' && selectedDocId ? (
          <DocumentDetailPage
            collectionId={selectedDocId}
            onBack={() => navigateTo('catalog')}
            onOpenAuth={() => handleOpenAuth('login')}
            onSelectSubject={handleSelectSubject}
          />
        ) : null}

        {view === 'about' ? <AboutPage onNavigate={navigateTo} /> : null}

        {view === 'workspace' ? (
          <UserWorkspace
            onOpenDetail={handleOpenDetail}
            onLoggedOut={() => navigateTo('home')}
          />
        ) : null}

        {view === 'admin' ? (
          <AdminDashboard
            onOpenDetail={handleOpenDetail}
            onLoggedOut={() => navigateTo('home')}
          />
        ) : null}
      </main>

      {view !== 'admin' ? (
        <Footer onNavigate={navigateTo} onSelectType={handleSelectType} />
      ) : null}

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authInitialTab}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(role) => {
          if (view !== 'detail') {
            navigateTo(role === 'admin' ? 'admin' : 'workspace');
          }
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RepositoryApp />
    </AuthProvider>
  );
}
