import React from 'react';
import { ExternalLink, Square, CheckSquare } from 'lucide-react';
import { AiAnalysisResult } from '../types';
import { TEAM_COLORS } from '../constants';

interface DataTableProps {
  data: any[] | any;
  analysisData?: Record<string, AiAnalysisResult>;
}

const COLUMN_MAPPING: Record<string, string> = {
  bidNtceNo: '공고번호',
  bidNtceDt: '공고일시',
  bidNtceNm: '공고명',
  dminsttNm: '수요기관',
  presmptPrce: '추정가격',
  bidPrcsSttusNm: '상태',
  ntceKindNm: '공고종류',
  bidNtceDtlUrl: '상세URL',
  openerDt: '개찰일시',
};

const DataTable: React.FC<DataTableProps> = ({ data }) => {
  const safeData = Array.isArray(data) ? data : (data ? [data] : []);

  if (safeData.length === 0) return <div className="p-4 text-gray-400">데이터가 없습니다.</div>;

  // Dynamically generate headers based on the first item's keys
  // Prioritize common headers, then append others
  const allKeys = Object.keys(safeData[0]);
  const priorityKeys = ['bidNtceNo', 'bidNtceNm', 'dminsttNm', 'bidNtceDt', 'presmptPrce', 'bidPrcsSttusNm'];
  const otherKeys = allKeys.filter(k => !priorityKeys.includes(k) && typeof safeData[0][k] !== 'object');
  
  // Show at most 8 columns to prevent overflow, unless it's a small object
  const headers = [...priorityKeys.filter(k => allKeys.includes(k)), ...otherKeys].slice(0, 10);

  const formatValue = (key: string, value: any, row: any) => {
    if (key === 'presmptPrce' && !isNaN(Number(value)) && value) {
        return new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' }).format(Number(value));
    }
    if (key === 'bidNtceDt' && typeof value === 'string' && value.length >= 8) {
        return `${value.substring(0,4)}.${value.substring(4,6)}.${value.substring(6,8)}`;
    }
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (value === null || value === undefined) return '-';
    return String(value); // Force string for rendering
  };

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm text-left whitespace-nowrap">
        <thead className="bg-slate-50 text-slate-500 font-medium">
          <tr>
            {headers.map(h => <th key={h} className="px-4 py-3 font-bold text-slate-600 uppercase text-xs tracking-wider">{COLUMN_MAPPING[h] || h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {safeData.map((row, i) => (
            <tr key={i} className="hover:bg-slate-50 transition-colors">
              {headers.map(h => (
                <td key={h} className="px-4 py-3 text-slate-700 max-w-xs truncate" title={String(row[h])}>
                    {h === 'bidNtceNm' ? (
                        <div className="font-bold text-slate-900">{row[h]}</div>
                    ) : formatValue(h, row[h], row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default DataTable;