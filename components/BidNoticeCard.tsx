import React, { memo, useState, useMemo } from 'react';
import { ExternalLink, Star, Sparkles, BrainCircuit, RefreshCw, Lightbulb, AlertTriangle, StopCircle, FileText, ChevronDown, ChevronUp, Award, Target, CheckCircle2, Hash, BookOpen, Search, ShieldAlert } from 'lucide-react';
import { AiAnalysisResult } from '../types';
import { TEAM_COLORS, EDUCATION_KEYWORDS } from '../constants';

interface BidNoticeCardProps {
  item: any;
  analysis?: AiAnalysisResult;
  isBookmarked: boolean;
  isExpanded: boolean;
  majorKeywords?: string[]; // User defined major keywords
  onToggleBookmark: (item: any) => void;
  onAnalyze: (item: any) => void;
  onToggleExpand: (id: string) => void;
  onStopAnalysis?: (id: string) => void;
}

// Robust date formatting
const formatDateStr = (dateStr?: string) => {
  if (!dateStr) return '-';
  const clean = dateStr.replace(/[^0-9]/g, '');
  if (clean.length < 8) return dateStr;
  return `${clean.substring(0, 4)}-${clean.substring(4, 6)}-${clean.substring(6, 8)}`;
};

const getDDay = (targetDateStr?: string | null) => {
    if (!targetDateStr) return null;
    const clean = targetDateStr.replace(/[^0-9]/g, '');
    if (clean.length < 8) return null;
    
    const year = parseInt(clean.substring(0, 4), 10);
    const month = parseInt(clean.substring(4, 6), 10) - 1;
    const day = parseInt(clean.substring(6, 8), 10);
    
    const target = new Date(year, month, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "D-Day";
    if (diffDays > 0) return `D-${diffDays}`;
    return `종료`;
};

// Helper component to render list items with icons
const AnalysisList = ({ content, type }: { content: string, type: 'strength' | 'risk' }) => {
    if (!content) return null;
    // Clean asterisks if present
    const cleanContent = content.replace(/\*/g, '');
    const lines = cleanContent.split('\n').filter(line => line.trim() !== '');

    return (
        <ul className="space-y-3">
            {lines.map((line, idx) => {
                // Remove common list markers
                const cleanLine = line.replace(/^[-•]\s*/, '').replace(/^\d+\.\s*/, '').trim();
                if (!cleanLine) return null;

                return (
                    <li key={idx} className="flex items-start gap-3 text-sm leading-relaxed text-slate-700">
                        <div className={`mt-0.5 flex-shrink-0 w-5 h-5 flex items-center justify-center rounded-full ${
                            type === 'strength' ? 'bg-blue-100 text-blue-600' : 'bg-orange-100 text-orange-600'
                        }`}>
                            {type === 'strength' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                        </div>
                        <span>{cleanLine}</span>
                    </li>
                );
            })}
        </ul>
    );
};

// --- Star Rating Component ---
const StarRating = ({ score }: { score: number }) => {
    // Handle legacy scores (0-100) by converting to 1-5
    // If score > 5, assume it's out of 100.
    const normalizedScore = score > 5 ? Math.round(score / 20) : score;
    const finalScore = Math.min(5, Math.max(0, normalizedScore));

    return (
        <div className="flex items-center gap-0.5" title={`${finalScore} / 5 점`}>
            {[1, 2, 3, 4, 5].map((star) => (
                <Star 
                    key={star} 
                    className={`w-3.5 h-3.5 ${star <= finalScore ? 'fill-yellow-400 text-yellow-400' : 'text-slate-200'}`} 
                />
            ))}
        </div>
    );
};

const BidNoticeCard: React.FC<BidNoticeCardProps> = memo(({ 
  item, 
  analysis, 
  isBookmarked, 
  isExpanded, 
  majorKeywords = [],
  onToggleBookmark, 
  onAnalyze, 
  onToggleExpand,
  onStopAnalysis
}) => {
  const [showRawData, setShowRawData] = useState(false);

  // Safe Date Access
  const noticeDate = item.bidNtceDt;
  
  // Calculate Submission Deadline
  // Requirement: Earliest of bidWrrntyRcptClseDt, bidClseDt, bidPrtcptRegstClseDt
  const closeDate = useMemo(() => {
      const candidates = [
          item.bidWrrntyRcptClseDt, 
          item.bidClseDt, 
          item.bidPrtcptRegstClseDt
      ].filter(d => d && typeof d === 'string' && d.trim().length >= 8);

      if (candidates.length === 0) return null;
      
      // Sort to find the earliest date
      candidates.sort();
      return candidates[0];
  }, [item]);

  const closeDDay = getDDay(closeDate);
  const isClosed = closeDDay === '종료';
  const isUrgent = closeDDay === 'D-Day' || (closeDDay?.startsWith('D-') && parseInt(closeDDay.split('-')[1]) <= 3);

  // Expanded fields
  const agencyName = item.ntceInsttNm || '-';
  const deptName = item.dminsttNm || '-';
  const contactName = item.chrgrNm || item.bidChrgrNm || '-';
  const contactPhone = item.chrgrTelNo || item.bidChrgrTelNo || '-';
  const budget = item.presmptPrce 
      ? new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' }).format(Number(item.presmptPrce)) 
      : '금액미정';

  // Analysis State
  const aiKeywords = Array.isArray(analysis?.keywords) ? analysis.keywords : [];
  const hasAnalysis = analysis?.status === 'done';
  const isLoading = analysis?.status === 'loading';
  const isError = analysis?.status === 'error';
  const isStopped = analysis?.status === 'stopped';
  const isReportMode = analysis?.score === 0;

  // --- Static Relevance Calculation ---
  const { matchedEducation, matchedMajor, relevanceScore } = useMemo(() => {
      const text = (item.bidNtceNm + " " + item.dminsttNm).toLowerCase();
      
      const foundEducation = EDUCATION_KEYWORDS.filter(k => text.includes(k.toLowerCase()));
      const foundMajor = majorKeywords.filter(k => text.includes(k.toLowerCase()));
      
      // Simple score: 10 points per keyword match
      const score = (foundEducation.length + foundMajor.length) * 10;
      
      return { matchedEducation: foundEducation, matchedMajor: foundMajor, relevanceScore: score };
  }, [item.bidNtceNm, item.dminsttNm, majorKeywords]);

  // Combined Keywords for Display (Unique)
  const allStaticKeywords = Array.from(new Set([...matchedEducation, ...matchedMajor]));

  // Relevance Badge Text
  let relevanceBadge = null;
  if (relevanceScore >= 30) relevanceBadge = { label: '매우 높음', color: 'bg-indigo-100 text-indigo-700' };
  else if (relevanceScore >= 20) relevanceBadge = { label: '높음', color: 'bg-blue-100 text-blue-700' };
  else if (relevanceScore > 0) relevanceBadge = { label: '보통', color: 'bg-slate-100 text-slate-600' };

  // Determine if we have structured data
  // New API returns JSON fields mapped to 'strategy' (Strength) and 'risk' (Risk)
  const hasStructuredReport = analysis?.strategy || analysis?.risk;
  
  // Render raw streaming text for loading or toggle
  const renderStreamingContent = () => {
      if (!analysis?.streamingText) return null;
      const lines = analysis.streamingText.split('\n');
      return (
          <div className="bg-slate-900 text-slate-100 p-4 rounded-xl text-xs font-mono leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto shadow-inner">
             <div className="flex items-center gap-2 mb-2 text-green-400 font-bold animate-pulse">
                <BrainCircuit className="w-3 h-3" /> 실시간 분석 중...
             </div>
             {lines.map((line, i) => (
                 <div key={i} className="text-slate-300 pl-2 opacity-80">
                     {line}
                 </div>
             ))}
          </div>
      );
  };

  return (
    <div className={`transition-colors hover:bg-slate-50 ${isExpanded ? 'bg-blue-50/30' : ''}`}>
      <div className="p-5 flex gap-5">
        {/* Left: Info */}
        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onToggleExpand(item.bidNtceNo)}>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-2 flex-wrap">
            <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-500">#{item.bidNtceNo}</span>
            {!isClosed && (
                <span className={`px-1.5 py-0.5 rounded font-bold text-xs ${isUrgent ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                    {closeDDay ? `마감 ${closeDDay}` : '마감일 미정'}
                </span>
            )}
            
            {/* Matching Team Badge */}
            {hasAnalysis && analysis!.matchingTeam && (
                <span className={`px-2 py-0.5 rounded font-bold text-xs flex items-center gap-1 ${TEAM_COLORS[analysis!.matchingTeam] || 'bg-gray-100 text-gray-600'}`}>
                    <Target className="w-3 h-3" />
                    {analysis!.matchingTeam}
                </span>
            )}

            {/* Static Relevance Badge (Show if > 0, numericized) */}
            {relevanceScore > 0 && relevanceBadge && (
                 <span 
                    className={`px-2 py-0.5 rounded font-bold text-xs flex items-center gap-1 cursor-help ${relevanceBadge.color}`}
                    title={`키워드 매칭 점수: ${relevanceScore}점\n(매칭된 키워드 1개당 10점, 교육 키워드 포함시 가산)`}
                 >
                    <Search className="w-3 h-3" />
                    {relevanceBadge.label} {relevanceScore}점
                </span>
            )}
          </div>

          <h3 className="font-bold text-lg text-slate-900 leading-snug mb-2 group-hover:text-blue-700">
            {item.bidNtceNm}
          </h3>

          {/* Keywords & Analysis Summary */}
          <div className="flex flex-wrap items-center gap-y-2 gap-x-3 mb-3 animate-fade-in">
             {/* 1. Static Matched Keywords (Always visible) */}
             {allStaticKeywords.map((k, idx) => {
                 // Differentiate style for Education vs Major
                 const isEdu = matchedEducation.includes(k);
                 return (
                    <span key={`static-${idx}`} className={`flex items-center gap-0.5 px-2 py-1 rounded text-[11px] font-bold border ${isEdu ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-green-50 text-green-600 border-green-100'}`}>
                        {isEdu ? <BookOpen className="w-3 h-3" /> : <Hash className="w-3 h-3" />}
                        {k}
                    </span>
                 );
             })}

             {/* 2. AI Score (Only if analyzed) */}
             {hasAnalysis && !isReportMode && (
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-2 py-1 rounded-md shadow-sm">
                     <StarRating score={analysis!.score} />
                     <span className="text-xs font-bold text-slate-700 pt-0.5">{analysis!.score}</span>
                </div>
             )}
             
             {/* 3. AI Extra Keywords (Only if analyzed, exclude duplicates) */}
             {hasAnalysis && aiKeywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {aiKeywords.filter(k => !allStaticKeywords.includes(k)).map((k, idx) => (
                        <span key={`ai-${idx}`} className="flex items-center gap-0.5 px-2 py-1 bg-slate-100 text-slate-600 rounded text-[11px] font-medium border border-slate-200">
                            <Hash className="w-3 h-3 text-slate-400" />
                            {k}
                        </span>
                    ))}
                </div>
             )}
          </div>

          <div className="bg-slate-50/50 rounded-lg p-3 border border-slate-100 text-xs text-slate-600 grid grid-cols-2 gap-y-2 gap-x-6">
              <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-bold min-w-[60px]">공고게시일</span>
                  <span className="font-medium text-slate-700">{formatDateStr(noticeDate)}</span>
              </div>
              <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-bold min-w-[60px]">제출종료일</span>
                  <span className="font-medium text-slate-700 text-blue-700">{formatDateStr(closeDate || '')}</span>
              </div>
              <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                  <span className="text-slate-400 font-bold min-w-[60px]">사업금액</span>
                  <span className="font-bold text-slate-800">{budget}</span>
              </div>
               <div className="col-span-1 hidden sm:block"></div>
              <div className="w-full h-px bg-slate-200 col-span-2 my-1"></div>
              <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-bold min-w-[60px]">공고기관</span>
                  <span className="truncate" title={agencyName}>{agencyName}</span>
              </div>
              <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-bold min-w-[60px]">부서명</span>
                  <span className="truncate" title={deptName}>{deptName}</span>
              </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex flex-col items-end gap-2 justify-start pl-4 border-l border-slate-100 min-w-[100px]">
          <div className="flex gap-1 mb-2">
            <button 
              onClick={(e) => { e.stopPropagation(); onToggleBookmark(item); }}
              className={`p-2 rounded-lg transition-colors ${isBookmarked ? 'text-yellow-400 hover:bg-yellow-50' : 'text-slate-300 hover:text-yellow-400 hover:bg-slate-100'}`}
            >
              <Star className={`w-5 h-5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
            <a 
              href={item.bidNtceDtlUrl} 
              target="_blank" 
              rel="noreferrer" 
              className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink className="w-5 h-5" />
            </a>
          </div>

          {/* Action Buttons */}
          {isLoading ? (
                <button 
                    onClick={(e) => { e.stopPropagation(); onStopAnalysis?.(item.bidNtceNo); }}
                    className="w-full flex flex-col items-center justify-center gap-1 p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold transition-colors shadow-sm"
                >
                    <StopCircle className="w-4 h-4" />
                    <span className="text-[10px]">중단</span>
                </button>
            ) : hasAnalysis ? (
                 <button 
                    onClick={(e) => { e.stopPropagation(); onAnalyze(item); }}
                    className="w-full flex flex-col items-center justify-center gap-1 p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg text-xs font-bold transition-colors border border-transparent hover:border-slate-200"
                    title="보고서 다시 생성"
                >
                    <RefreshCw className="w-4 h-4" />
                    <span className="text-[10px] text-center">보고서<br/>업데이트</span>
                </button>
            ) : (
                <button 
                    onClick={(e) => { e.stopPropagation(); onAnalyze(item); }}
                    className="w-full flex flex-col items-center justify-center gap-1 p-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg text-xs font-bold transition-all shadow-md transform hover:scale-105 active:scale-95"
                >
                    {isError || isStopped ? (
                        <>
                            <RefreshCw className="w-4 h-4" />
                            <span className="text-[10px]">재시도</span>
                        </>
                    ) : (
                        <>
                            <FileText className="w-4 h-4" />
                            <span className="text-[10px] text-center">맞춤<br/>보고서</span>
                        </>
                    )}
                </button>
            )}
        </div>
      </div>

      {/* Expanded Analysis Content */}
      {isExpanded && (
        <div className="bg-slate-50 border-t border-slate-100 p-6 animate-slide-down">
          {isLoading && renderStreamingContent()}
          
          {hasAnalysis && (
            <div>
            {hasStructuredReport ? (
               // NEW STRUCTURED REPORT LAYOUT (Using direct JSON fields)
               <div className="space-y-4">
                  <div className="flex flex-col gap-6">
                      {/* Strength Card */}
                      {analysis.strategy && (
                          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden group hover:shadow-md transition-shadow">
                                <div className="px-5 py-4 border-b border-slate-100 bg-blue-50/50 flex items-center gap-2">
                                    <div className="p-1.5 bg-blue-100 rounded-lg text-blue-600">
                                        <Award className="w-5 h-5" />
                                    </div>
                                    <h4 className="font-bold text-slate-800 text-sm">
                                        기업 강점 분석
                                    </h4>
                                </div>
                                <div className="p-5">
                                    <AnalysisList content={analysis.strategy} type="strength" />
                                </div>
                           </div>
                      )}
                      
                      {/* Risk Card */}
                      {analysis.risk && (
                           <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden group hover:shadow-md transition-shadow">
                                <div className="px-5 py-4 border-b border-slate-100 bg-orange-50/50 flex items-center gap-2">
                                    <div className="p-1.5 bg-orange-100 rounded-lg text-orange-600">
                                        <ShieldAlert className="w-5 h-5" />
                                    </div>
                                    <h4 className="font-bold text-slate-800 text-sm">
                                        리스크 분석
                                    </h4>
                                </div>
                                <div className="p-5">
                                    <AnalysisList content={analysis.risk} type="risk" />
                                </div>
                           </div>
                      )}
                  </div>
               </div>
            ) : (
               // FALLBACK for old data or error states
               <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                   <div className="text-center text-slate-500 text-sm">
                        상세 분석 데이터가 없습니다. (재분석을 눌러주세요)
                   </div>
                   <div className="mt-6 flex justify-center">
                       <button onClick={() => onAnalyze(item)} className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1">
                           <RefreshCw className="w-3 h-3" /> 지금 보고서 생성하기
                       </button>
                   </div>
               </div>
            )}
            
            {/* RAW DATA TOGGLE (Collapsible) */}
            <div className="mt-6 pt-4 border-t border-slate-200">
                <button
                    onClick={() => setShowRawData(!showRawData)}
                    className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
                >
                    {showRawData ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    <span>원본 데이터 (Raw JSON) 확인</span>
                </button>
                {showRawData && (
                    <div className="mt-3 bg-slate-800 text-slate-200 p-4 rounded-xl text-xs font-mono whitespace-pre-wrap leading-relaxed shadow-inner">
                        {analysis?.streamingText || "원본 데이터가 없습니다."}
                    </div>
                )}
            </div>
            </div>
          )}
          
          {/* Default/Error/Stopped States */}
          {!hasAnalysis && !isLoading && (
            <div className="text-center py-8">
                <div className="flex flex-col items-center gap-2">
                   {isError && <AlertTriangle className="w-6 h-6 text-red-400 mb-1" />}
                   {isStopped && <StopCircle className="w-6 h-6 text-orange-400 mb-1" />}
                   
                   <p className="text-slate-600 text-sm font-bold">
                       {isError ? '보고서 생성 중 오류가 발생했습니다.' : isStopped ? '생성이 중단되었습니다.' : '아직 생성된 맞춤 보고서가 없습니다.'}
                   </p>
                   
                   {isError && <p className="text-red-400 text-xs mb-2 max-w-xs truncate">{analysis.reason}</p>}
                   
                   <button onClick={() => onAnalyze(item)} className="px-4 py-2 bg-indigo-600 text-white shadow-lg rounded-lg text-xs font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2 mt-2">
                     <FileText className="w-3 h-3" /> {isError || isStopped ? '다시 생성하기' : '맞춤 보고서 생성하기'}
                   </button>
                   <p className="text-xs text-slate-400 mt-2">기업 정보와 공고를 비교 분석하여 강점과 리스크를 파악합니다.</p>
                </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default BidNoticeCard;