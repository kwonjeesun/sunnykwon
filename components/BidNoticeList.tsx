import React, { memo } from 'react';
import BidNoticeCard from './BidNoticeCard';
import { AiAnalysisResult } from '../types';

interface BidNoticeListProps {
  items: any[];
  analysisResults: Record<string, AiAnalysisResult>;
  bookmarks: any[];
  expandedRowId: string | null;
  majorKeywords?: string[]; // Prop passed down
  onToggleBookmark: (item: any) => void;
  onAnalyze: (item: any) => void;
  onToggleExpand: (id: string) => void;
  onStopAnalysis?: (id: string) => void;
}

const BidNoticeList: React.FC<BidNoticeListProps> = memo(({
  items,
  analysisResults,
  bookmarks,
  expandedRowId,
  majorKeywords = [],
  onToggleBookmark,
  onAnalyze,
  onToggleExpand,
  onStopAnalysis
}) => {
  if (!items || items.length === 0) return null;

  return (
    <div className="divide-y divide-slate-100">
      {items.map((item) => {
        // Use composite key for unique React Key
        const uniqueKey = item.bidNtceNo ? `${item.bidNtceNo}-${item.bidNtceOrd || '0'}` : Math.random().toString();
        
        // Strict bookmark check using Ord
        const isBookmarked = bookmarks.some(b => 
            b.bidNtceNo === item.bidNtceNo && 
            String(b.bidNtceOrd || '00') === String(item.bidNtceOrd || '00')
        );
        
        return (
          <BidNoticeCard 
            key={uniqueKey}
            item={item}
            analysis={analysisResults[item.bidNtceNo]}
            isBookmarked={isBookmarked}
            isExpanded={expandedRowId === item.bidNtceNo}
            majorKeywords={majorKeywords}
            onToggleBookmark={onToggleBookmark}
            onAnalyze={onAnalyze}
            onToggleExpand={onToggleExpand}
            onStopAnalysis={onStopAnalysis}
          />
        );
      })}
    </div>
  );
});

export default BidNoticeList;