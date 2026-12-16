import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Layers,
  Search,
  Bookmark,
  Sparkles,
  ArrowRight,
  FileText,
  Copy,
  Check,
  Share2,
  Heart,
  Shuffle,
  Loader2,
  Play,
  GraduationCap,
} from 'lucide-react';
import {
  QuestionBankSubject,
  QuestionBankTopic,
  QuestionBankSubtopic
} from '../../../types/questionBank';
import {
  BANGLA_CATEGORY_TREE,
  BANGLA_CATEGORY_BY_ID_MAP,
  BanglaCategoryNode
} from '../data/banglaCategoryList';
import {
  getCategoryNodeUrl,
  navigateToQuestionBankUrl
} from '../utils/questionBankRouter';
import { getSubtopicsByTopic } from '../services/subtopicService';
import {
  resolveBanglaNodeQuestionCount,
  resolveBanglaTaxonomyTarget,
} from '../utils/banglaTaxonomyMap';

interface TopicListViewProps {
  subject: QuestionBankSubject;
  topics: QuestionBankTopic[];
  isLoading: boolean;
  activeNode?: BanglaCategoryNode | null;
  onBack: () => void;
  onSelectTopic: (topic: QuestionBankTopic) => void;
  onSelectTopicGroup?: (topicIds: string[], title: string) => void;
  onPracticeAllSubject: () => void;
  onTakeSubjectQuiz?: () => void;
  onTakeTopicQuiz?: (topic: QuestionBankTopic) => void;
  onSelectSubtopic?: (topic: QuestionBankTopic, subtopic: QuestionBankSubtopic) => void;
  onRefreshTopics?: () => void;
  onNavigateToNode?: (node: BanglaCategoryNode) => void;
}

export const TopicListView: React.FC<TopicListViewProps> = ({
  subject,
  topics,
  isLoading,
  activeNode,
  onBack,
  onSelectTopic,
  onSelectTopicGroup,
  onPracticeAllSubject,
  onTakeSubjectQuiz,
  onTakeTopicQuiz,
  onSelectSubtopic,
  onNavigateToNode,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    bangla: true,
  });
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [subtopicsByTopic, setSubtopicsByTopic] = useState<Record<string, QuestionBankSubtopic[]>>({});
  const [loadingSubtopicsFor, setLoadingSubtopicsFor] = useState<string | null>(null);

  // If activeNode is passed via URL routing, auto-expand its ancestor path
  useEffect(() => {
    if (activeNode) {
      const expanded: Record<string, boolean> = { [activeNode.id]: true };
      let curr: BanglaCategoryNode | undefined = activeNode;
      while (curr && curr.parentId) {
        expanded[curr.parentId] = true;
        curr = BANGLA_CATEGORY_BY_ID_MAP[curr.parentId];
      }
      setExpandedNodes((prev) => ({ ...prev, ...expanded }));
    }
  }, [activeNode]);

  // Navigate into a category node with children (always enters on single click)
  const toggleNode = (node: BanglaCategoryNode, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedNodes((prev) => ({
      ...prev,
      [node.id]: true,
    }));

    const url = getCategoryNodeUrl(node);
    navigateToQuestionBankUrl(url);
    if (onNavigateToNode) {
      onNavigateToNode(node);
    }
  };

  // Expand all or collapse all
  const handleExpandAll = () => {
    const allExpanded: Record<string, boolean> = {};
    function collect(node: BanglaCategoryNode) {
      allExpanded[node.id] = true;
      if (node.children) {
        node.children.forEach(collect);
      }
    }
    collect(BANGLA_CATEGORY_TREE);
    setExpandedNodes(allExpanded);
  };

  const handleCollapseAll = () => {
    setExpandedNodes({});
  };

  // Copy shareable URL for this specific topic / subtopic
  const handleCopyNodeUrl = (node: BanglaCategoryNode, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const relativeUrl = getCategoryNodeUrl(node);
    const fullUrl = `${window.location.origin}${relativeUrl}`;
    navigator.clipboard?.writeText(fullUrl).then(() => {
      setCopiedUrl(node.id);
      setTimeout(() => setCopiedUrl(null), 2000);
    }).catch(() => {});
  };

  // Convert BanglaCategoryNode to compatible Firestore QuestionBankTopic / QuestionBankSubtopic / Branch query
  const handleOpenPracticeForNode = (
    node: BanglaCategoryNode,
    parentTopicNode?: BanglaCategoryNode,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();

    const target = resolveBanglaTaxonomyTarget(node);

    // Subject root
    if (node.id === 'bangla') {
      onPracticeAllSubject();
      return;
    }

    // Multi-topic branch (e.g. বাংলা সাহিত্য, বাংলা ভাষা ও ব্যাকরণ, আধুনিক যুগ)
    if (target?.topicIds && target.topicIds.length > 0 && onSelectTopicGroup) {
      onSelectTopicGroup(target.topicIds, `${node.name} অনুশীলন`);
      return;
    }

    const resolvedTopicId = target?.topicId;
    const resolvedSubtopicId = target?.subtopicId;

    const matchingTopic = topics.find((topic) =>
      (resolvedTopicId && topic.id === resolvedTopicId) ||
      topic.id === (parentTopicNode?.id || node.id) ||
      topic.slug === (parentTopicNode?.slug || node.slug) ||
      topic.name === (parentTopicNode?.name || node.name)
    );

    const topicObj: QuestionBankTopic = {
      id: matchingTopic?.id || resolvedTopicId || parentTopicNode?.id || node.id,
      subjectId: subject.id,
      name: resolvedSubtopicId ? (matchingTopic?.name || parentTopicNode?.name || node.name) : (node.name || matchingTopic?.name || ''),
      slug: matchingTopic?.slug || parentTopicNode?.slug || node.slug,
      description: matchingTopic?.description || parentTopicNode?.description || node.description || '',
      questionCount: matchingTopic?.questionCount || 0,
      subtopicCount: node.children?.length || 0,
      sortOrder: matchingTopic?.sortOrder || node.sortOrder,
      isActive: true,
      createdAt: null as any,
      updatedAt: null as any,
    };

    if (resolvedSubtopicId && onSelectSubtopic) {
      const matchingSubtopic = subtopicsByTopic[topicObj.id]?.find(
        (subtopic) => subtopic.id === resolvedSubtopicId || subtopic.slug === node.slug || subtopic.name === node.name
      );
      const subtopicObj: QuestionBankSubtopic = {
        id: matchingSubtopic?.id || resolvedSubtopicId,
        subjectId: subject.id,
        topicId: topicObj.id,
        name: node.name || matchingSubtopic?.name || '',
        slug: matchingSubtopic?.slug || node.slug,
        description: matchingSubtopic?.description || node.description,
        questionCount: matchingSubtopic?.questionCount || 0,
        sortOrder: matchingSubtopic?.sortOrder || node.sortOrder,
        isActive: true,
        createdAt: null as any,
        updatedAt: null as any,
      };
      onSelectSubtopic(topicObj, subtopicObj);
    } else if (resolvedTopicId) {
      onSelectTopic(topicObj);
    } else if (node.level > 2 && onSelectSubtopic) {
      const subtopicObj: QuestionBankSubtopic = {
        id: node.id,
        subjectId: subject.id,
        topicId: topicObj.id,
        name: node.name,
        slug: node.slug,
        description: node.description,
        questionCount: 0,
        sortOrder: node.sortOrder,
        isActive: true,
        createdAt: null as any,
        updatedAt: null as any,
      };
      onSelectSubtopic(topicObj, subtopicObj);
    } else {
      onSelectTopic(topicObj);
    }
  };

  // Filter helper: check if node or any of its descendants matches query
  const matchesSearch = (node: BanglaCategoryNode, query: string): boolean => {
    if (!query) return true;
    const q = query.toLowerCase();
    if (node.name.toLowerCase().includes(q)) return true;
    if (node.description && node.description.toLowerCase().includes(q)) return true;
    if (node.children) {
      return node.children.some((child) => matchesSearch(child, q));
    }
    return false;
  };

  const hasSearch = searchQuery.trim().length > 0;

  // Level badge generator
  const getLevelBadge = (level: number) => {
    switch (level) {
      case 1:
        return { text: 'প্রধান বিষয় (Main Topic)', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
      case 2:
        return { text: 'শাখা (Branch)', color: 'bg-teal-100 text-teal-800 border-teal-300' };
      case 3:
        return { text: 'অধ্যায় (Topic)', color: 'bg-blue-100 text-blue-800 border-blue-300' };
      case 4:
        return { text: 'সাব-টপিক (Subtopic)', color: 'bg-indigo-100 text-indigo-800 border-indigo-300' };
      default:
        return { text: 'বিষয়ভিত্তিক আইটেম', color: 'bg-slate-100 text-slate-700 border-slate-300' };
    }
  };

  // Node Icon generator
  const renderNodeIcon = (level: number, _isExpanded: boolean) => {
    switch (level) {
      case 1:
        return <BookOpen className="w-5 h-5 text-emerald-700" />;
      case 2:
        return <Layers className="w-4 h-4 text-teal-700" />;
      case 3:
        return <Bookmark className="w-4 h-4 text-blue-700" />;
      case 4:
        return <FileText className="w-3.5 h-3.5 text-indigo-700" />;
      default:
        return <Sparkles className="w-3.5 h-3.5 text-amber-600" />;
    }
  };

  /**
   * Recursive component to render a Category Node and its children
   */
  // Local favorite state storage
  const [favorites, setFavorites] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('qb_topic_favorites');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleFavorite = (nodeId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavorites((prev) => {
      const next = { ...prev, [nodeId]: !prev[nodeId] };
      try {
        localStorage.setItem('qb_topic_favorites', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Resolve real question counts from Firestore topics & subtopics via taxonomy mapping
  const getNodeQuestionCount = (node: BanglaCategoryNode): number | null => {
    return resolveBanglaNodeQuestionCount(node, subject.questionCount, topics, subtopicsByTopic);
  };

  const isBanglaSubject = subject.id === 'subject-bangla' || subject.name.toLocaleLowerCase().includes('বাংলা');

  // Preload Firestore subtopics for Bangla topics so subtopic counts & IDs match reliably
  useEffect(() => {
    if (!isBanglaSubject || topics.length === 0) return;
    let cancelled = false;
    const missingTopics = topics.filter((topic) => !subtopicsByTopic[topic.id]);
    if (missingTopics.length === 0) return;

    Promise.all(
      missingTopics.map(async (topic) => {
        try {
          const children = await getSubtopicsByTopic(topic.id, true);
          return [topic.id, children] as const;
        } catch {
          return [topic.id, [] as QuestionBankSubtopic[]] as const;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      setSubtopicsByTopic((current) => {
        const next = { ...current };
        for (const [topicId, children] of entries) {
          next[topicId] = children;
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [isBanglaSubject, topics]);
  const visibleTopics = topics.filter((topic) =>
    !searchQuery.trim() || `${topic.name} ${topic.description || ''}`.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())
  );

  const toggleDynamicSubtopics = async (topic: QuestionBankTopic) => {
    if (expandedTopicId === topic.id) {
      setExpandedTopicId(null);
      return;
    }
    setExpandedTopicId(topic.id);
    if (subtopicsByTopic[topic.id]) return;
    setLoadingSubtopicsFor(topic.id);
    try {
      const children = await getSubtopicsByTopic(topic.id, true);
      setSubtopicsByTopic((current) => ({ ...current, [topic.id]: children }));
    } catch {
      setSubtopicsByTopic((current) => ({ ...current, [topic.id]: [] }));
    } finally {
      setLoadingSubtopicsFor(null);
    }
  };

  /**
   * Recursive component to render Category Node with requested Dark Card, Progress Ring, Heart Favorite, and Action Buttons
   */
  const renderCategoryNode = (
    node: BanglaCategoryNode,
    parentNode?: BanglaCategoryNode,
    index = 0
  ) => {
    if (hasSearch && !matchesSearch(node, searchQuery)) {
      return null;
    }

    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = hasSearch ? true : Boolean(expandedNodes[node.id]);
    const isTargetActive = activeNode?.id === node.id;
    const isFav = Boolean(favorites[node.id]);
    const qCount = getNodeQuestionCount(node);
    const subtopicsCount = node.children ? node.children.length : 0;
    const qCountFormatted = qCount === null ? '—' : qCount >= 1000 ? `${(qCount / 1000).toFixed(1)}K` : String(qCount);

    const isLevel1 = node.level === 1;
    const isLevel2 = node.level === 2;
    const isLevel3 = node.level === 3;

    return (
      <div key={node.id} id={`topic-node-${node.id}`} className="w-full">
        {/* Dark Styled Question Bank Card */}
        <article
          onClick={(e) => {
            if (hasChildren) {
              toggleNode(node, e);
            } else {
              handleOpenPracticeForNode(node, parentNode, e);
            }
          }}
          className={`group transition-all duration-200 cursor-pointer rounded-3xl p-5 sm:p-6 md:p-7 border ${
            isTargetActive
              ? 'ring-2 ring-emerald-400 border-emerald-400 shadow-xl'
              : 'border-slate-800/80 hover:border-slate-700 shadow-lg'
          } ${
            isLevel1
              ? 'bg-[#1e2027]'
              : isLevel2
              ? 'bg-[#28292f]'
              : isLevel3
              ? 'bg-[#2f313a]'
              : 'bg-[#353742]'
          }`}
        >
          {/* Card Heading: Title on left, Heart Favorite + Share on right */}
          <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#e8e4ec] group-hover:text-white transition-colors tracking-tight flex items-center gap-2">
              <span className="text-slate-400 font-bold">{index + 1}.</span>
              <span>{node.name}</span>
            </h2>

            <div className="flex items-center gap-3 shrink-0">
              {/* Copy URL Link */}
              <button
                type="button"
                onClick={(e) => handleCopyNodeUrl(node, e)}
                title="সরাসরি লিংক কপি করুন"
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {copiedUrl === node.id ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
              </button>

              {/* Heart Favorite Button */}
              <button
                type="button"
                onClick={(e) => toggleFavorite(node.id, e)}
                className={`flex items-center gap-1.5 p-1 transition-transform active:scale-110 cursor-pointer ${
                  isFav ? 'text-[#ff4757]' : 'text-slate-500 hover:text-slate-300'
                }`}
                title={isFav ? 'ফেভারিট থেকে সরান' : 'ফেভারিটে যোগ করুন'}
              >
                <Heart
                  className="w-6 h-6 sm:w-7 sm:h-7"
                  fill={isFav ? 'currentColor' : 'none'}
                  strokeWidth={2}
                />
                <span className="text-sm sm:text-base font-bold text-[#e8e4ec]">
                  {isFav ? 1 : 0}
                </span>
              </button>
            </div>
          </div>

          {/* Stats Section: Progress Ring + 0.00% Read Stat + Subtopics & Questions count */}
          <div className="grid grid-cols-[auto_1fr] sm:grid-cols-[100px_minmax(120px,1fr)_minmax(180px,1.2fr)] items-center gap-4 sm:gap-6 mb-5 sm:mb-6 pb-4 sm:pb-5 border-b border-white/5">
            {/* Circular Progress Ring */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-1.5 bg-[#17617d] flex items-center justify-center shrink-0 shadow-inner">
              <div className="w-full h-full rounded-full bg-[#28292f] flex items-center justify-center text-center p-1">
                <span className="text-xs sm:text-sm font-bold text-[#e8e4ec] whitespace-nowrap">
                  {qCount === null ? '—' : `0/${qCountFormatted}`}
                </span>
              </div>
            </div>

            {/* Read Percentage Stat */}
            <div className="text-sm sm:text-base md:text-lg text-[#c7c4cf] leading-snug">
              <span className="font-semibold text-white">0.00%</span> প্রশ্ন
              <br />
              পড়া হয়েছে
            </div>

            {/* Subtopics & Questions Counts */}
            <div className="col-span-2 sm:col-span-1 text-sm sm:text-base md:text-lg text-[#c7c4cf] space-y-0.5 sm:text-right">
              {hasChildren && (
                <div className="font-medium text-slate-300">
                  Subtopics: <span className="font-bold text-white">{subtopicsCount}</span>
                </div>
              )}
              <div className="font-medium text-slate-300">
                Questions: <span className="font-bold text-white">{qCount === null ? '—' : qCount.toLocaleString('bn-BD')}</span>
              </div>
            </div>
          </div>

          {/* Action Buttons: All Questions | All Subtopics | Random Quiz */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
            {/* 1. All Questions */}
            <button
              type="button"
              onClick={(e) => handleOpenPracticeForNode(node, parentNode, e)}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[48px] px-4 sm:px-6 rounded-2xl bg-[#373b89] hover:bg-[#4347a3] text-white text-xs sm:text-sm md:text-base font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>All Questions</span>
            </button>

            {/* 2. All Subtopics - opens in separate dedicated URL link/page */}
            {hasChildren && (
              <button
                type="button"
                onClick={(e) => {
                  if (e) e.stopPropagation();
                  const targetUrl = getCategoryNodeUrl(node);
                  navigateToQuestionBankUrl(targetUrl);
                  if (onNavigateToNode) {
                    onNavigateToNode(node);
                  }
                }}
                className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[48px] px-4 sm:px-6 rounded-2xl bg-[#574238] hover:bg-[#695044] text-white text-xs sm:text-sm md:text-base font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>All Subtopics</span>
                <ChevronRight className="w-4 h-4 text-amber-200" />
              </button>
            )}

            {/* 3. Random Quiz */}
            <button
              type="button"
              onClick={(e) => {
                if (e) e.stopPropagation();
                if (onTakeSubjectQuiz) {
                  onTakeSubjectQuiz();
                } else {
                  handleOpenPracticeForNode(node, parentNode, e);
                }
              }}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[48px] px-4 sm:px-6 rounded-2xl bg-[#3d4050] hover:bg-[#4a4d60] text-white text-xs sm:text-sm md:text-base font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <Shuffle className="w-4 h-4 text-teal-300" />
              <span>Random Quiz</span>
            </button>
          </div>
        </article>
      </div>
    );
  };

  if (!isBanglaSubject) {
    return (
      <div className="space-y-5 animate-fadeIn">
        <div className="rounded-3xl bg-slate-950 text-white p-5 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div>
              <button type="button" onClick={onBack} className="text-xs font-semibold text-slate-300 hover:text-white mb-3">← বিষয় তালিকায় ফিরুন</button>
              <h1 className="text-2xl sm:text-3xl font-black">{subject.name}</h1>
              <p className="text-sm text-slate-300 mt-2">{subject.description || 'বিষয়ভিত্তিক অধ্যায় বেছে নিয়ে অনুশীলন শুরু করুন।'}</p>
              <div className="text-xs text-slate-400 mt-3">
                {topics.length.toLocaleString('bn-BD')}টি সক্রিয় টপিক · {subject.questionCount.toLocaleString('bn-BD')}টি প্রশ্ন
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onPracticeAllSubject} className="min-h-11 inline-flex items-center gap-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-sm">
                <Play className="w-4 h-4" /> সব প্রশ্ন অনুশীলন
              </button>
              {onTakeSubjectQuiz && <button type="button" onClick={onTakeSubjectQuiz} className="min-h-11 inline-flex items-center gap-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm">
                <GraduationCap className="w-4 h-4" /> কুইজ
              </button>}
            </div>
          </div>
          <label className="relative block max-w-xl">
            <span className="sr-only">টপিক খুঁজুন</span>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="টপিক খুঁজুন" className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder:text-slate-500 outline-none focus:border-emerald-500" />
          </label>
        </div>

        {isLoading ? <div className="py-12 text-center text-slate-500"><Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />টপিক লোড হচ্ছে…</div> : visibleTopics.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">এই বিষয়ে কোনো টপিক পাওয়া যায়নি।</div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {visibleTopics.map((topic) => (
              <article key={topic.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <button type="button" onClick={() => onSelectTopic(topic)} className="text-left min-w-0">
                    <h2 className="font-extrabold text-slate-900 text-lg hover:text-emerald-700">{topic.name}</h2>
                    {topic.description && <p className="text-sm text-slate-500 mt-1 line-clamp-2">{topic.description}</p>}
                  </button>
                  <div className="shrink-0 text-right text-xs text-slate-500">
                    <div className="font-bold text-slate-800">{topic.questionCount.toLocaleString('bn-BD')} প্রশ্ন</div>
                    <div>{topic.subtopicCount.toLocaleString('bn-BD')} সাবটপিক</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => onSelectTopic(topic)} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-700">অনুশীলন</button>
                  {onTakeTopicQuiz && <button type="button" onClick={() => onTakeTopicQuiz(topic)} className="px-3 py-2 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100">কুইজ নিন</button>}
                  {topic.subtopicCount > 0 && <button type="button" onClick={() => void toggleDynamicSubtopics(topic)} className="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200">
                    {expandedTopicId === topic.id ? 'সাবটপিক লুকান' : 'সাবটপিক দেখুন'}
                  </button>}
                </div>
                {expandedTopicId === topic.id && (
                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    {loadingSubtopicsFor === topic.id ? <p className="text-xs text-slate-500">সাবটপিক লোড হচ্ছে…</p> :
                      (subtopicsByTopic[topic.id] || []).length ? subtopicsByTopic[topic.id].map((subtopic) => (
                        <button key={subtopic.id} type="button" onClick={() => onSelectSubtopic?.(topic, subtopic)} className="w-full flex justify-between gap-3 p-2.5 rounded-xl text-left bg-slate-50 hover:bg-emerald-50 text-sm">
                          <span className="font-semibold text-slate-700">{subtopic.name}</span>
                          <span className="text-xs text-slate-500 shrink-0">{subtopic.questionCount.toLocaleString('bn-BD')} প্রশ্ন</span>
                        </button>
                      )) : <p className="text-xs text-slate-500">এই টপিকে কোনো সাবটপিক নেই।</p>}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Determine current node to display:
  // If drilled down into a node with children, show its children;
  // if drilled down into a leaf node (no children), show the leaf node itself instead of falling back to root cards.
  const isDrilledDown = Boolean(activeNode && activeNode.id !== 'bangla');
  const isLeafNode = Boolean(isDrilledDown && activeNode && (!activeNode.children || activeNode.children.length === 0));
  const displayItems = isDrilledDown && activeNode
    ? (activeNode.children && activeNode.children.length > 0 ? activeNode.children : [activeNode])
    : BANGLA_CATEGORY_TREE.children || [];

  // Total count for current page scope
  const activeQuestionCount = isDrilledDown && activeNode ? getNodeQuestionCount(activeNode) : subject.questionCount;
  const totalQuestionsDisplay = activeQuestionCount === null ? '—' : activeQuestionCount.toLocaleString('bn-BD');

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* If drilled down into a specific topic, render Back / Breadcrumb navigation */}
      {isDrilledDown && activeNode && (
        <div className="flex items-center justify-between gap-3 bg-[#1e2027] border border-slate-800 rounded-2xl p-3 sm:p-4 text-xs sm:text-sm text-slate-300">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (activeNode.parentId) {
                  const parent = BANGLA_CATEGORY_BY_ID_MAP[activeNode.parentId];
                  if (parent && parent.id !== 'bangla') {
                    const parentUrl = getCategoryNodeUrl(parent);
                    navigateToQuestionBankUrl(parentUrl);
                    if (onNavigateToNode) onNavigateToNode(parent);
                    return;
                  }
                }
                navigateToQuestionBankUrl('/question-bank/topic');
                if (onNavigateToNode) onNavigateToNode(BANGLA_CATEGORY_TREE);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>পেছনে যান</span>
            </button>

            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-slate-400 font-medium">
              <button
                type="button"
                onClick={() => {
                  navigateToQuestionBankUrl('/question-bank/topic');
                  if (onNavigateToNode) onNavigateToNode(BANGLA_CATEGORY_TREE);
                }}
                className="hover:text-emerald-400 cursor-pointer"
              >
                টপিক
              </button>
              {activeNode.path.map((segment, idx) => (
                <React.Fragment key={idx}>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span
                    className={
                      idx === activeNode.path.length - 1
                        ? 'text-white font-bold bg-white/10 px-2 py-0.5 rounded-md'
                        : 'text-slate-300'
                    }
                  >
                    {segment}
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Summary message per requested design */}
      <div className="text-sm sm:text-base text-slate-300 bg-[#1e2027] border border-slate-800 rounded-2xl p-4 sm:p-5 leading-relaxed">
        মোট প্রশ্ন: <span className="font-bold text-white">{totalQuestionsDisplay}টি</span>
        {isLeafNode && activeNode
          ? ` (${activeNode.name} — সরাসরি প্রশ্ন অনুশীলন বা কুইজ শুরু করুন)`
          : isDrilledDown && activeNode
          ? ` (${activeNode.name} এর অন্তর্ভুক্ত সাব-টপিকসমূহ)`
          : ', বিষয় ও সাব-টপিকসমূহ নিচে সুবিন্যস্ত রয়েছে।'}
      </div>

      {/* Main Hierarchical Cards Container */}
      <div className="space-y-4">
        {displayItems.map((item, idx) =>
          renderCategoryNode(
            item,
            isLeafNode && item.parentId ? BANGLA_CATEGORY_BY_ID_MAP[item.parentId] : (activeNode || BANGLA_CATEGORY_TREE),
            idx
          )
        )}
      </div>
    </div>
  );
};
