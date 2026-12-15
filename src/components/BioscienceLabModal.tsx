/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { safeFetchJson } from '../lib/apiClient';
import {
  FlaskConical,
  X,
  Search,
  BookOpen,
  Dna,
  Atom,
  ExternalLink,
  Sparkles,
  Award,
  Layers,
  Activity,
  Bot,
  Flame,
  CheckCircle2,
} from 'lucide-react';

interface BioscienceLabModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAskCoach: (prompt: string, title?: string) => void;
  onAskAssistant: (prompt: string) => void;
}

interface CompoundData {
  name: string;
  arName: string;
  enName: string;
  cid: number;
  formula: string;
  weight: string;
  smiles: string;
  imageUrl: string;
  mechanismAr: string;
  clinicalDoseAr: string;
  safetyAr: string;
  issnEvidenceTier: string;
}

interface PubMedPaper {
  pmid: string;
  title: string;
  journal: string;
  pubdate: string;
  authors: string;
  pubmedUrl: string;
  keyFindingAr: string;
  doi?: string;
}

const PRESET_COMPOUNDS = [
  { id: 'creatine', label: 'الكرياتين (Creatine)', query: 'creatine' },
  { id: 'caffeine', label: 'الكافيين (Caffeine)', query: 'caffeine' },
  { id: 'beta-alanine', label: 'بيتا ألانين (Beta-Alanine)', query: 'beta-alanine' },
  { id: 'citrulline', label: 'سيترولين (Citrulline)', query: 'citrulline' },
  { id: 'leucine', label: 'لوسين (L-Leucine)', query: 'leucine' },
];

const PRESET_PUBMED_TOPICS = [
  'Creatine monohydrate muscle hypertrophy',
  'Protein timing resistance training',
  'Hydration athletic performance exercise',
  'Sleep extension growth hormone recovery',
];

export const BioscienceLabModal: React.FC<BioscienceLabModalProps> = ({
  isOpen,
  onClose,
  onAskCoach,
  onAskAssistant,
}) => {
  const [activeTab, setActiveTab] = useState<'compounds' | 'pubmed' | 'pathways'>('compounds');

  // Compounds state
  const [selectedCompoundName, setSelectedCompoundName] = useState('creatine');
  const [compoundData, setCompoundData] = useState<CompoundData | null>(null);
  const [isCompoundLoading, setIsCompoundLoading] = useState(false);
  const [compoundInput, setCompoundInput] = useState('');

  // PubMed state
  const [pubMedQuery, setPubMedQuery] = useState('Creatine monohydrate muscle hypertrophy');
  const [papers, setPapers] = useState<PubMedPaper[]>([]);
  const [isPubMedLoading, setIsPubMedLoading] = useState(false);

  // Fetch Compound Data from PubChem proxy
  const fetchCompound = async (name: string) => {
    setIsCompoundLoading(true);
    try {
      const result = await safeFetchJson<{ success?: boolean; compound?: CompoundData }>(
        `/api/science/compound-info?name=${encodeURIComponent(name)}`,
        undefined,
        {
          success: true,
          compound: {
            name: name || 'creatine',
            arName: name === 'caffeine' ? 'الكافيين اللامائي' : 'الكرياتين مونوهيدرات',
            enName: name === 'caffeine' ? 'Caffeine' : 'Creatine Monohydrate',
            cid: name === 'caffeine' ? 2519 : 586,
            formula: name === 'caffeine' ? 'C8H10N4O2' : 'C4H9N3O2',
            weight: name === 'caffeine' ? '194.19 g/mol' : '131.13 g/mol',
            smiles: name === 'caffeine' ? 'CN1C=NC2=C1C(=O)N(C(=O)N2C)C' : 'CN(CC(=O)O)C(=N)N',
            issnEvidenceTier: 'مستوى أ (Tier A - دليل علمي مثبت)',
            mechanismAr: 'يعمل على تحسين كفاءة إنتاج الطاقة العضلية وتأخير الإجهاد الفسيولوجي.',
            clinicalDoseAr: 'راجع الجرعات الموصى بها وفق النشاط والوزن.',
            safetyAr: 'مركب آمن ومدروس سريرياً في السجلات الرياضية العالمية.',
            imageUrl: `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${name === 'caffeine' ? 2519 : 586}/PNG?image_size=300x300`,
          },
        }
      );

      if (result.data?.compound) {
        setCompoundData(result.data.compound);
        setSelectedCompoundName(result.data.compound.name);
      }
    } catch (e) {
      console.warn('Failed to load compound info:', e);
    } finally {
      setIsCompoundLoading(false);
    }
  };

  // Fetch PubMed research papers from proxy
  const searchPubMed = async (queryText: string) => {
    setIsPubMedLoading(true);
    try {
      const defaultPapers: PubMedPaper[] = [
        {
          pmid: '28615996',
          title: 'International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine',
          journal: 'J Int Soc Sports Nutr',
          pubdate: '2017',
          authors: 'Kreider RB, Kalman DS, Antonio J, et al.',
          doi: '10.1186/s12970-017-0173-z',
          pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/28615996/',
          keyFindingAr: 'الكرياتين مونوهيدرات هو المكمل الغذائي الأكثر فاعلية المتاح حالياً لزيادة القدرة على أداء التمارين عالية الكثافة والكتلة العضلية اللادهنية.',
        },
        {
          pmid: '29497576',
          title: 'Effects of protein supplement timing with respect to exercise on muscle hypertrophy: a systematic review and meta-analysis',
          journal: 'Br J Sports Med',
          pubdate: '2018',
          authors: 'Schoenfeld BJ, Aragon AA, Krieger JW.',
          doi: '10.1136/bjsports-2017-097608',
          pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/29497576/',
          keyFindingAr: 'إجمالي كمية البروتين اليومية (1.6 - 2.2 جم/كجم) هو العامل الحاسم للبناء العضلي، بينما نافذة التوقيت بعد التمرين أكثر مرونة مما كان يُعتقد سابقاً.',
        },
      ];

      const result = await safeFetchJson<{ success?: boolean; papers?: PubMedPaper[] }>(
        `/api/science/pubmed-search?query=${encodeURIComponent(queryText)}`,
        undefined,
        {
          success: true,
          papers: defaultPapers,
        }
      );

      if (Array.isArray(result.data?.papers) && result.data.papers.length > 0) {
        setPapers(result.data.papers);
      } else {
        setPapers(defaultPapers);
      }
    } catch (e) {
      console.warn('Failed to load PubMed research:', e);
    } finally {
      setIsPubMedLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    if (isOpen) {
      if (!compoundData) fetchCompound('creatine');
      if (papers.length === 0) searchPubMed('Creatine monohydrate muscle hypertrophy');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-4xl h-[92vh] sm:h-[86vh] bg-[#111114] border border-orange-500/35 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-[#F8F7F4]">
        {/* Top Crimson-Orange Accent Bar */}
        <div className="h-0.5 w-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 shrink-0" />

        {/* Top Header Bar */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#181113] via-[#111114] to-[#1A1410] border-b border-white/[0.08] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-red-600 via-red-500 to-orange-500 flex items-center justify-center text-white shadow-[0_8px_20px_rgba(101,163,13,0.4)] border border-orange-400/30">
              <FlaskConical className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-base sm:text-xl text-[#F8F7F4]">مختبر العلوم الحيوية الرياضية</h3>
                <span className="text-[10px] sm:text-xs px-2.5 py-0.5 rounded-lg bg-orange-500/15 text-orange-300 font-bold border border-orange-500/30">
                  أدلة سريرية محكّمة
                </span>
              </div>
              <p className="text-xs text-stone-400">
                كيمياء المكملات (PubChem) · الأبحاث السريرية (PubMed) · المسارات الفسيولوجية للجسم
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المختبر"
            className="p-2 rounded-xl bg-[#16161B] text-stone-400 hover:text-[#F8F7F4] hover:bg-[#221916] border border-white/10 transition cursor-pointer"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Main Tabs */}
        <div className="grid grid-cols-3 bg-[#0B0B0E] border-b border-white/[0.08] p-1.5 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('compounds')}
            className={`flex items-center justify-center gap-2 py-2 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer border ${
              activeTab === 'compounds'
                ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-[0_6px_18px_rgba(101,163,13,0.3)]'
                : 'text-stone-400 hover:text-[#F8F7F4] hover:bg-[#16161B] border-transparent'
            }`}
          >
            <Atom className={`w-4 h-4 ${activeTab === 'compounds' ? 'text-white' : 'text-orange-400'}`} />
            <span>كيمياء المكملات (PubChem)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pubmed')}
            className={`flex items-center justify-center gap-2 py-2 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer border ${
              activeTab === 'pubmed'
                ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-[0_6px_18px_rgba(101,163,13,0.3)]'
                : 'text-stone-400 hover:text-[#F8F7F4] hover:bg-[#16161B] border-transparent'
            }`}
          >
            <BookOpen className={`w-4 h-4 ${activeTab === 'pubmed' ? 'text-white' : 'text-red-400'}`} />
            <span>أبحاث سريرية (PubMed)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pathways')}
            className={`flex items-center justify-center gap-2 py-2 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer border ${
              activeTab === 'pathways'
                ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-[0_6px_18px_rgba(101,163,13,0.3)]'
                : 'text-stone-400 hover:text-[#F8F7F4] hover:bg-[#16161B] border-transparent'
            }`}
          >
            <Dna className={`w-4 h-4 ${activeTab === 'pathways' ? 'text-white' : 'text-amber-400'}`} />
            <span>المسارات الخلوية (mTOR)</span>
          </button>
        </div>

        {/* Tab 1: Compounds & PubChem Explorer */}
        {activeTab === 'compounds' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#08080A]/60">
            {/* Quick Example Chips */}
            <div className="space-y-1.5">
              <span className="text-xs text-stone-400 font-bold block">مركبات ومكملات شائعة (اضغط للمعاينة الفورية):</span>
              <div className="flex flex-wrap gap-2">
                {PRESET_COMPOUNDS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => fetchCompound(c.query)}
                    className={`text-xs px-3 py-1.5 rounded-xl border transition font-bold cursor-pointer ${
                      selectedCompoundName.toLowerCase() === c.query.toLowerCase()
                        ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-[0_6px_16px_rgba(101,163,13,0.3)]'
                        : 'bg-[#16161B] hover:bg-[#221916] text-stone-300 border-white/10 hover:border-orange-500/40'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Compound Search */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (compoundInput.trim()) fetchCompound(compoundInput);
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={compoundInput}
                  onChange={(e) => setCompoundInput(e.target.value)}
                  placeholder="ابحث عن أي مركب أو فيتامين (مثل: كافيين، أوميجا 3، جلوتامين، زنك)..."
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl pr-10 pl-4 py-2.5 text-xs sm:text-sm text-[#F8F7F4] placeholder-stone-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isCompoundLoading}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-xs sm:text-sm transition shrink-0 shadow-[0_8px_20px_rgba(101,163,13,0.35)] border border-orange-400/30 cursor-pointer disabled:opacity-50"
              >
                {isCompoundLoading ? 'جاري الفحص...' : 'فحص المركب'}
              </button>
            </form>

            {/* Compound Data Card */}
            {compoundData && (
              <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                  {/* 2D Molecular Structure from PubChem */}
                  <div className="w-40 h-40 sm:w-44 sm:h-44 bg-white rounded-2xl p-2.5 flex flex-col items-center justify-center shrink-0 shadow-lg border border-orange-500/30">
                    <img
                      src={compoundData.imageUrl}
                      alt={compoundData.enName}
                      className="w-full h-full object-contain filter drop-shadow-sm"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                    <span className="text-[10px] text-stone-600 font-mono mt-1">PubChem CID: {compoundData.cid}</span>
                  </div>

                  {/* Header & Identifiers */}
                  <div className="flex-1 space-y-2 text-center sm:text-right">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-orange-500/15 text-orange-300 border border-orange-500/30 text-[11px] font-bold">
                      <Award className="w-3.5 h-3.5" />
                      <span>{compoundData.issnEvidenceTier}</span>
                    </div>

                    <h4 className="text-xl sm:text-2xl font-black text-[#F8F7F4]">{compoundData.arName}</h4>
                    <p className="text-xs font-mono text-orange-300">{compoundData.enName}</p>

                    {/* Monospace Molecular Identifiers */}
                    <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                      <div className="bg-[#0B0B0E] p-2.5 rounded-xl border border-white/[0.08]">
                        <span className="text-[10px] text-stone-500 block">الصيغة الجزيئية:</span>
                        <code className="font-mono text-amber-300 font-bold">{compoundData.formula}</code>
                      </div>
                      <div className="bg-[#0B0B0E] p-2.5 rounded-xl border border-white/[0.08]">
                        <span className="text-[10px] text-stone-500 block">الوزن الجزيئي:</span>
                        <code className="font-mono text-orange-300 font-bold">{compoundData.weight}</code>
                      </div>
                    </div>

                    {compoundData.smiles && (
                      <div className="bg-[#0B0B0E] p-2.5 rounded-xl border border-white/[0.08] text-right overflow-x-auto">
                        <span className="text-[10px] text-stone-500 block">Canonical SMILES:</span>
                        <code className="font-mono text-[11px] text-stone-300 whitespace-nowrap">{compoundData.smiles}</code>
                      </div>
                    )}
                  </div>
                </div>

                {/* Physiology Mechanism & Dosing */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-white/[0.08]">
                  <div className="p-3.5 rounded-xl bg-[#0B0B0E] border border-orange-500/20 space-y-1">
                    <h5 className="text-xs font-bold text-orange-300 flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-orange-400" />
                      <span>الآلية البيولوجية داخل الخلية العضلية:</span>
                    </h5>
                    <p className="text-xs text-stone-300 leading-relaxed">{compoundData.mechanismAr}</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0B0B0E] border border-red-500/20 space-y-1">
                    <h5 className="text-xs font-bold text-red-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-red-400" />
                      <span>الجرعة المعتمدة سريرياً وتوقيتها:</span>
                    </h5>
                    <p className="text-xs text-stone-300 leading-relaxed">{compoundData.clinicalDoseAr}</p>
                  </div>
                </div>

                {/* Direct Action to AI Chatbots */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                  <span className="text-xs text-stone-400">ناقش تفاصيل هذا المركب مع:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onAskCoach(
                          `اشرحلي مكمل ${compoundData.arName} (${compoundData.enName}) علمياً: متى آخذه، الجرعة الصحيحة لبياناتي، وهل أحتاجه فعلاً؟`,
                          `مكمل ${compoundData.arName}`
                        );
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white text-xs font-bold transition shadow-[0_6px_18px_rgba(101,163,13,0.3)] border border-orange-400/30 cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>كوتش فورمة FORMA</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onAskAssistant(
                          `قدم لي تحليلاً بيوكيميائياً معمقاً لمركب ${compoundData.enName} (PubChem CID: ${compoundData.cid}) وتأثيره على الأداء الرياضي ومستقبلات الخلايا.`
                        );
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-[#221916] text-orange-300 border border-orange-500/35 hover:border-orange-400/60 text-xs font-bold transition cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>مساعد فورمة الذكي 🤖</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: PubMed Research & Clinical Evidence */}
        {activeTab === 'pubmed' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#08080A]/60">
            {/* Quick Topic Chips */}
            <div className="space-y-1.5">
              <span className="text-xs text-stone-400 font-bold block">موضوعات بحثية سريرية جاهزة:</span>
              <div className="flex flex-wrap gap-2">
                {PRESET_PUBMED_TOPICS.map((topic, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setPubMedQuery(topic);
                      searchPubMed(topic);
                    }}
                    className={`text-xs px-3 py-1.5 rounded-xl border transition font-bold cursor-pointer ${
                      pubMedQuery === topic
                        ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-[0_6px_16px_rgba(101,163,13,0.3)]'
                        : 'bg-[#16161B] hover:bg-[#221916] text-stone-300 border-white/10 hover:border-orange-500/40'
                    }`}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom PubMed Search */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (pubMedQuery.trim()) searchPubMed(pubMedQuery);
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pubMedQuery}
                  onChange={(e) => setPubMedQuery(e.target.value)}
                  placeholder="ابحث في أبحاث PubMed الطبية (بالإنجليزية، مثل: hypertrophy, caffeine fatigue, hydration)..."
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl pr-10 pl-4 py-2.5 text-xs sm:text-sm text-[#F8F7F4] placeholder-stone-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isPubMedLoading}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-xs sm:text-sm transition shrink-0 shadow-[0_8px_20px_rgba(101,163,13,0.35)] border border-orange-400/30 cursor-pointer disabled:opacity-50"
              >
                {isPubMedLoading ? 'جاري البحث...' : 'بحث في PubMed'}
              </button>
            </form>

            {/* Papers List */}
            <div className="space-y-3">
              {papers.map((paper) => (
                <div
                  key={paper.pmid}
                  className="p-4 rounded-2xl bg-[#111114] border border-white/[0.08] hover:border-orange-500/40 transition space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h5 className="text-sm font-bold text-[#F8F7F4] leading-snug">{paper.title}</h5>
                    <a
                      href={paper.pubmedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1 font-mono shrink-0 bg-orange-500/15 px-2.5 py-1 rounded-lg border border-orange-500/30"
                    >
                      <span>PMID: {paper.pmid}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-stone-400 font-mono flex-wrap">
                    <span className="text-amber-300 font-semibold">{paper.journal}</span>
                    <span>·</span>
                    <span>{paper.pubdate}</span>
                    <span>·</span>
                    <span className="truncate max-w-xs">{paper.authors}</span>
                  </div>

                  {paper.keyFindingAr && (
                    <div className="p-3 rounded-xl bg-[#0B0B0E] border border-white/[0.08] text-xs text-stone-200">
                      <strong className="text-orange-400 block mb-0.5">الخلاصة السريرية للبحث:</strong>
                      {paper.keyFindingAr}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Molecular & Cellular Pathways */}
        {activeTab === 'pathways' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#08080A]/60">
            <div className="rounded-2xl bg-[#111114] border border-orange-500/25 p-5 space-y-4">
              <div className="flex items-center gap-2 text-orange-400 font-bold text-sm">
                <Dna className="w-5 h-5 text-orange-400" />
                <span>المسار الجزيئي للبناء والهدم العضلي (mTOR vs AMPK)</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* mTOR Pathway */}
                <div className="p-4 rounded-xl bg-[#0B0B0E] border border-orange-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <h6 className="font-bold text-orange-300 text-sm">مسار mTORC1 (البناء والتضخم)</h6>
                    <span className="text-[10px] bg-orange-500/15 text-orange-300 border border-orange-500/30 px-2 py-0.5 rounded-lg font-bold">
                      Anabolism
                    </span>
                  </div>
                  <p className="text-stone-300 leading-relaxed">
                    يتم تحفيزه عبر الشد الميكانيكي (Mechanical Tension) في الجيم وتوافر الأحماض الأمينية الأساسية (خاصة اللوسين). يؤدي لتفعيل S6K1 وترجمة خيوط بروتين الأكتين والمايوسين لبناء الألياف العضلية.
                  </p>
                  <div className="text-[11px] text-orange-400 font-medium">
                    المحفزات: أوزان المقاومة · 2.5-3 جم لوسين · نوم عميق · فائض سعرات خفيف
                  </div>
                </div>

                {/* AMPK Pathway */}
                <div className="p-4 rounded-xl bg-[#0B0B0E] border border-red-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <h6 className="font-bold text-red-300 text-sm">مسار AMPK (حساس الطاقة والحرق)</h6>
                    <span className="text-[10px] bg-red-500/15 text-red-300 border border-red-500/30 px-2 py-0.5 rounded-lg font-bold">
                      Energy Sensing
                    </span>
                  </div>
                  <p className="text-stone-300 leading-relaxed">
                    ينشط عند انخفاض مخزون الـ ATP الخلوي (أثناء الكارديو الطويل أو الصيام وعجز السعرات). يحفز حرق الدهون وزيادة كثافة الميتوكوندريا، لكنه يثبط mTOR مؤقتاً لتوفير الطاقة.
                  </p>
                  <div className="text-[11px] text-red-400 font-medium">
                    المحفزات: الكارديو المستمر · عجز السعرات · الكافيين · الصيام المتقطع
                  </div>
                </div>
              </div>

              {/* Energy Shuttle Diagram */}
              <div className="p-4 rounded-xl bg-[#0B0B0E] border border-white/[0.08] space-y-2 text-xs">
                <h6 className="font-bold text-amber-300 text-sm flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span>دورة استعادة طاقة الفوسفوكرياتين (ATP-PCr Shuttle)</span>
                </h6>
                <p className="text-stone-300 leading-relaxed">
                  أثناء تكرارات الرفع الثقيل (1-5 ثوانٍ)، يتحلل الـ ATP إلى ADP. يقوم إنزيم <strong className="text-orange-300">Creatine Kinase</strong> بنقل مجموعة فوسفات فورياً من جزيء الفوسفوكرياتين المخزن لإعادة بناء الـ ATP في أجزاء من الثانية دون الحاجة لأكسجين. هذا يفسر لماذا يمنحك الكرياتين زيادة فورية في تكراراتك الأخيرة!
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
