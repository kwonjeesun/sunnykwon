import React from 'react';
import { FileSpreadsheet, X, ExternalLink, CheckCircle2, AlertTriangle } from 'lucide-react';

interface ExportGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const ExportGuideModal: React.FC<ExportGuideModalProps> = ({ isOpen, onClose, onConfirm }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-slide-up transform transition-all">
        <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            구글 시트 내보내기 가이드
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-full hover:bg-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6 space-y-5">
          <div className="flex items-start gap-3 p-4 bg-green-50 text-green-800 rounded-xl border border-green-100 shadow-sm">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">데이터 복사 완료!</p>
              <p className="text-xs mt-1 opacity-90">북마크된 데이터가 클립보드에 저장되었습니다.</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
               <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-slate-600 border border-slate-200">1</div>
               <p className="text-sm text-slate-600 pt-0.5">
                 아래 <span className="font-bold text-green-700">'시트 열러 가기'</span> 버튼을 클릭합니다.
               </p>
            </div>
            <div className="flex items-start gap-3">
               <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-slate-600 border border-slate-200">2</div>
               <p className="text-sm text-slate-600 pt-0.5">
                 열린 시트에서 원하는 셀(예: A1)을 클릭합니다.
               </p>
            </div>
            <div className="flex items-start gap-3">
               <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-slate-600 border border-slate-200">3</div>
               <p className="text-sm text-slate-600 pt-0.5">
                 키보드의 <kbd className="text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-300 font-mono text-xs">Ctrl + V</kbd> (Mac은 Cmd + V)를 눌러 붙여넣기 합니다.
               </p>
            </div>
          </div>

          <div className="p-4 bg-orange-50 rounded-xl border border-orange-100 text-orange-800 text-xs">
             <div className="flex items-center gap-2 font-bold mb-1">
                <AlertTriangle className="w-4 h-4" />
                왜 자동으로 입력되지 않나요?
             </div>
             <p className="leading-relaxed opacity-90">
               브라우저 보안 정책상 웹사이트가 사용자의 파일을 직접 수정할 수 없습니다. 
               (편집 권한이 있어도 API 인증 없이는 외부 접근이 차단됩니다.)
             </p>
          </div>
        </div>

        <div className="p-5 bg-slate-50 border-t border-slate-100 flex gap-3">
          <button 
            onClick={onClose}
            className="flex-1 px-4 py-3 rounded-xl border border-slate-300 text-slate-600 font-bold hover:bg-white hover:text-slate-800 transition-colors text-sm"
          >
            닫기
          </button>
          <button 
            onClick={onConfirm}
            className="flex-1 px-4 py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 transition-colors shadow-lg shadow-green-200/50 flex items-center justify-center gap-2 text-sm"
          >
            <ExternalLink className="w-4 h-4" />
            시트 열러 가기
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExportGuideModal;