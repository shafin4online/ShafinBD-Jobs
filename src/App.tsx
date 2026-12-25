import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { JobProvider, useJobContext } from './context/JobContext';
import { Sidebar } from './components/Sidebar';
import { AdminSidebar } from './components/AdminSidebar';
import { TopHeader } from './components/TopHeader';
import { JobBoardView } from './components/JobBoardView';
import { JobDetailsPage } from './components/JobDetailsPage';
import { UserProfile } from './components/UserProfile';
import { StaticPages } from './components/pages/StaticPages';
import { ExamResultsPage } from './components/pages/ExamResultsPage';
import { AuthModal } from './components/AuthModal';
import { AccountActivationModal } from './components/AccountActivationModal';
import { Footer } from './components/Footer';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { NotificationPermissionModal } from './components/NotificationPermissionModal';
import { setupPushBroadcastListener } from './lib/pushNotification';
import { parseToDate } from './context/jobLifecycle';
import { LoginRequiredCard } from './components/LoginRequiredCard';
import { MobileFilterModal } from './components/MobileFilterModal';
import { SavedJobsList } from './components/profile/SavedJobsList';
import { AppearanceStudioView } from './components/AppearanceStudioView';
const AdminPanel = lazy(() => import('./components/AdminPanel').then((module) => ({ default: module.AdminPanel })));
const QuestionBankMain = lazy(() => import('./modules/questionBank/components/QuestionBankMain').then((module) => ({ default: module.QuestionBankMain })));

const MainContent: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab,
    jobs, 
    filters, 
    profile,
    showAuthModal, 
    setShowAuthModal,
    showActivationModal,
    setShowActivationModal,
    authUser,
    isAdminLoggedIn,
    selectedJobForModal,
    setSelectedJobForModal
  } = useJobContext();

  const isUserAdmin = isAdminLoggedIn;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filterCollapsed, setFilterCollapsed] = useState(true);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Hash & Popstate Listener for Job Details Page & Mobile Back Button Navigation
  const [currentHash, setCurrentHash] = useState(window.location.hash);

  useEffect(() => {
    // Setup real-time push broadcast listener for PWA devices
    const unsubscribe = setupPushBroadcastListener();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const newHash = window.location.hash;
      const pathname = window.location.pathname;
      setCurrentHash(newHash);

      if (newHash === '#/privacy' || newHash === '#/privacy-policy' || pathname === '/privacy' || pathname === '/privacy-policy') {
        setActiveTab('privacy-policy');
      }

      if (
        newHash === '#/question-bank' ||
        newHash.startsWith('#/question-bank/') ||
        newHash === '#/questions' ||
        newHash === '#/job-solutions' ||
        newHash === '#/previous-questions' ||
        pathname === '/question-bank' ||
        pathname.startsWith('/question-bank/') ||
        pathname === '/questions' ||
        pathname === '/job-solutions'
      ) {
        // Strip legacy #/question-bank/... hash so address bar always shows clean pathname
        if (newHash.startsWith('#/question-bank') || newHash.startsWith('#question-bank')) {
          const hashPath = `/${newHash.replace(/^#\/?/, '').replace(/\/+$/, '')}`;
          const cleanPath =
            pathname.startsWith('/question-bank') && pathname.length >= hashPath.length
              ? pathname.replace(/\/+$/, '')
              : hashPath;
          try {
            window.history.replaceState({ qbUrl: cleanPath }, '', `${cleanPath}${window.location.search}`);
            setCurrentHash('');
          } catch {
            // Safe ignore
          }
        }
        if (activeTab !== 'question-bank') {
          setActiveTab('question-bank');
        }
      }

      if (!newHash.startsWith('#/job/')) {
        setSelectedJobForModal(null);
      }
    };

    handleHashChange();

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, [setSelectedJobForModal, setActiveTab]);

  // Infinite Scroll State
  const [visibleCount, setVisibleCount] = useState(6);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const observerRef = useRef<HTMLDivElement | null>(null);

  // Determine active job from URL hash or context selection
  let currentJobFromHash = null;
  if (currentHash.startsWith('#/job/')) {
    const jobId = currentHash.replace('#/job/', '').split('?')[0];
    currentJobFromHash = jobs.find((j) => j.id === jobId) || selectedJobForModal;
  } else if (selectedJobForModal) {
    currentJobFromHash = selectedJobForModal;
  }

  // Filter logic
  const filteredJobs = jobs.filter((job) => {
    // Active vs Inactive Status filter
    if (filters.status === 'active' && job.status === 'closed') return false;
    if (filters.status === 'closed' && job.status !== 'closed') return false;

    // Specific Nav Tab filtering
    if (activeTab === 'govt-jobs' && !job.category.toLowerCase().includes('govt')) return false;
    if (activeTab === 'private-jobs' && !job.category.toLowerCase().includes('private')) return false;
    if (activeTab === 'university-admission' && !job.category.toLowerCase().includes('university') && !job.category.toLowerCase().includes('admission')) return false;
    if (activeTab === 'exam-results' && job.postType !== 'exam-result' && job.category !== 'Exam Result') return false;

    // Search keyword
    if (filters.searchKeyword) {
      const query = filters.searchKeyword.toLowerCase();
      const matchTitle = job.title.toLowerCase().includes(query);
      const matchCompany = job.company.toLowerCase().includes(query);
      const matchCategory = job.category.toLowerCase().includes(query);
      const matchDesc = job.description.toLowerCase().includes(query);
      if (!matchTitle && !matchCompany && !matchCategory && !matchDesc) return false;
    }

    // Category Filter
    if (filters.category !== 'All' && job.category !== filters.category) return false;

    // Job Type
    if (filters.jobType !== 'All' && job.jobType !== filters.jobType) return false;

    // Location
    if (filters.location !== 'All') {
      if (filters.location === 'Remote') {
        if (job.jobType !== 'Remote' && !job.location.toLowerCase().includes('remote')) return false;
      } else if (!job.location.toLowerCase().includes(filters.location.toLowerCase())) {
        return false;
      }
    }

    // Experience
    if (filters.experienceLevel !== 'All' && job.experienceLevel !== filters.experienceLevel) return false;

    return true;
  });

  // Sort jobs: Active/running jobs first (ending soonest at top), Inactive/expired jobs at the bottom (most recently updated/posted first)
  const sortedJobs = [...filteredJobs].sort((a, b) => {
    const now = new Date().getTime();
    const dateA = parseToDate(a.deadline);
    const dateB = parseToDate(b.deadline);
    const timeA = dateA ? dateA.getTime() : 0;
    const timeB = dateB ? dateB.getTime() : 0;

    const isExpiredA = (timeA > 0 && timeA - now <= 0) || a.status === 'closed';
    const isExpiredB = (timeB > 0 && timeB - now <= 0) || b.status === 'closed';

    if (!isExpiredA && !isExpiredB) {
      return (timeA || Infinity) - (timeB || Infinity); // Active: Soonest deadline first
    }
    if (isExpiredA && isExpiredB) {
      // Both inactive/expired: Most recently updated/posted first
      const updatedA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const updatedB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return updatedB - updatedA;
    }
    return isExpiredA ? 1 : -1; // Active jobs first, Inactive/Closed jobs at bottom
  });

  // Reset visible count when filters or active tab change
  useEffect(() => {
    setVisibleCount(6);
  }, [filters, activeTab]);

  // Infinite scroll observer setup
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && visibleCount < sortedJobs.length) {
          setIsLoadingMore(true);
          setTimeout(() => {
            setVisibleCount((prev) => prev + 6);
            setIsLoadingMore(false);
          }, 400);
        }
      },
      { threshold: 0.2 }
    );

    if (observerRef.current) {
      observer.observe(observerRef.current);
    }

    return () => observer.disconnect();
  }, [visibleCount, sortedJobs.length]);

  const displayedJobs = sortedJobs.slice(0, visibleCount);

  // If a job page URL or selected job is active, render full-screen Job Details Page
  if (currentJobFromHash) {
    return (
      <JobDetailsPage
        job={currentJobFromHash}
        onBack={() => {
          window.location.hash = '';
          setSelectedJobForModal(null);
        }}
      />
    );
  }

  return (
    <div
      className="theme-app-shell min-h-screen flex flex-col transition-colors duration-200"
      style={{ backgroundColor: 'var(--theme-bg)', color: 'var(--theme-ink)' }}
    >
      {/* Fixed Sidebar */}
      {isUserAdmin && activeTab === 'admin' ? (
        <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      ) : (
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      )}

      {/* Main Content Wrapper - Padded on desktop for fixed sidebar */}
      <div className="flex-1 lg:pl-64 sm:lg:pl-72 flex flex-col min-h-screen">
        <TopHeader 
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)} 
          onOpenMobileFilter={() => setIsMobileFilterOpen(true)}
          hideMobileSubNav={activeTab === 'question-bank'}
        />

        <main className="flex-1 px-0 py-2 sm:p-6 max-w-7xl w-full mx-auto space-y-3 sm:space-y-6">
          {/* JOBS BOARD / SPECIFIC CATEGORIES */}
          {['jobs', 'govt-jobs', 'private-jobs', 'university-admission'].includes(activeTab) && (
            <JobBoardView
              sortedJobs={sortedJobs}
              displayedJobs={displayedJobs}
              visibleCount={visibleCount}
              setVisibleCount={setVisibleCount}
              isLoadingMore={isLoadingMore}
              observerRef={observerRef}
              filterCollapsed={filterCollapsed}
              setFilterCollapsed={setFilterCollapsed}
            />
          )}

          {/* TAB: EXAM RESULTS */}
          {activeTab === 'exam-results' && <ExamResultsPage />}

          {/* TAB: QUESTION BANK */}
          {activeTab === 'question-bank' && (
            <div className="px-3 sm:px-0">
              <Suspense fallback={<div className="p-8 text-center text-slate-500">প্রশ্নব্যাংক লোড হচ্ছে…</div>}>
                <QuestionBankMain
                  userId={authUser?.uid || null}
                  onOpenAuthModal={() => setShowAuthModal(true)}
                />
              </Suspense>
            </div>
          )}

          {/* TAB: SAVED JOBS */}
          {activeTab === 'saved-jobs' && (
            <div className="px-3 sm:px-0">
              <SavedJobsList jobs={(jobs || []).filter((j) => (profile?.savedJobs || []).includes(j.id))} />
            </div>
          )}

          {/* TAB: CANDIDATE PROFILE */}
          {activeTab === 'profile' && (
            authUser ? (
              <UserProfile />
            ) : (
              <LoginRequiredCard
                iconType="profile"
                title="লগইন প্রয়োজন (Login Required)"
                description="প্রার্থী প্রোফাইল দেখতে বা তৈরি করতে অনুগ্রহ করে সাইন ইন অথবা নতুন একাউন্ট রেজিস্ট্রেশন করুন।"
              />
            )
          )}

          {/* TAB: APPLICATIONS */}
          {activeTab === 'applications' && (
            authUser ? (
              <UserProfile />
            ) : (
              <LoginRequiredCard
                iconType="applications"
                title="লগইন প্রয়োজন (Login Required)"
                description="আপনার আবেদনের তালিকা ও বিবরণ দেখতে অনুগ্রহ করে সাইন ইন করুন।"
              />
            )
          )}

          {/* TAB: APPEARANCE & THEME STUDIO */}
          {activeTab === 'appearance' && (
            <AppearanceStudioView onBack={() => setActiveTab('jobs')} />
          )}

          {/* TAB: ADMIN PANEL */}
          {activeTab === 'admin' && (
            <Suspense fallback={<div className="p-8 text-center text-slate-500">অ্যাডমিন প্যানেল লোড হচ্ছে…</div>}>
              <AdminPanel />
            </Suspense>
          )}

          {/* TAB: STATIC PAGES */}
          {['privacy-policy', 'terms', 'about', 'contact'].includes(activeTab) && (
            <StaticPages type={activeTab as any} />
          )}
        </main>

        <Footer />
      </div>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
      <AccountActivationModal isOpen={showActivationModal} onClose={() => setShowActivationModal(false)} />
      <PWAInstallPrompt />
      <NotificationPermissionModal />

      {/* Mobile Filter Sheet Modal */}
      <MobileFilterModal
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <JobProvider>
      <MainContent />
    </JobProvider>
  );
}
