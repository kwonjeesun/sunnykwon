import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Settings, Search, Database, Play, Plus, X, AlertCircle, Check, Calendar, ChevronLeft, ChevronRight, LayoutDashboard, Sparkles, Star, Layers, Code, Terminal, ListFilter, Building2, Trash2, RefreshCw, RotateCcw, Save, CheckSquare, Square, Globe, StopCircle, KeyRound, ShieldCheck, ShieldAlert, Ban, FileSpreadsheet, Download, ExternalLink, Info, CheckCircle2, Rocket, Copy, Mail, Clock, Tag } from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { AppConfig, ApiParameter, SavedPreset, ViewState, AiAnalysisResult } from './types';
import { ENDPOINTS, DEFAULT_CONFIG, EDUCATION_KEYWORDS } from './constants';
import { 
  loadConfig, saveConfig, loadPresets, loadBookmarks, toggleBookmark, 
  loadSearchSettings, saveSearchSettings, loadDefaultSearchSettings, 
  saveDefaultSearchSettings, DefaultSearchSettings,
  loadMajorAgencies, saveMajorAgencies, loadMajorKeywords, 
  saveMajorKeywords, loadExcludedKeywords, saveExcludedKeywords,
  loadCompanyInfo, saveCompanyInfo,
  loadCompanyUrl, saveCompanyUrl
} from './utils/storage';
import { fetchApiData } from './services/apiService';
import DataTable from './components/DataTable';
import JsonViewer from './components/JsonViewer';
import BidNoticeList from './components/BidNoticeList';
import ExportGuideModal from './components/ExportGuideModal';

interface FetchResult {
  endpointId: string;
  endpointName: string;
  data: any;
  error: string | null;
}

interface ToastMessage {
    id: number;
    message: string;
    type: 'success' | 'error' | 'info';
}

// Constants
const ITEMS_PER_PAGE = 20;

// --- Date Helpers ---
const formatDateForApi = (date: Date, isEnd: boolean) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const time = isEnd ? '2359' : '0000';
  return `${yyyy}${mm}${dd}${time}`;
};

const parseApiDateToInput = (apiStr: string) => {
  if (!apiStr || apiStr.length < 8) return '';
  const yyyy = apiStr.substring(0, 4);
  const mm = apiStr.substring(4, 6);
  const dd = apiStr.substring(6, 8);
  return `${yyyy}-${mm}-${dd}`;
};

// Split date range into 30-day chunks to bypass API limits
const splitDateRange = (startStr: string, endStr: string): { start: string, end: string }[] => {
    if(!startStr || !endStr || startStr.length < 8 || endStr.length < 8) return [{start: startStr, end: endStr}];

    const parseDate = (s: string) => new Date(
        parseInt(s.substring(0,4)), 
        parseInt(s.substring(4,6))-1, 
        parseInt(s.substring(6,8))
    );

    const start = parseDate(startStr);
    const end = parseDate(endStr);
    
    // Safety check
    if (start > end) return [{start: startStr, end: endStr}];

    const chunks = [];
    let current = new Date(start);

    // Limit to reasonable number of chunks to prevent browser freeze (e.g. max 12 chunks = 1 year)
    let safeGuard = 0;
    while (current <= end && safeGuard < 12) {
        safeGuard++;
        let chunkEnd = new Date(current);
        chunkEnd.setDate(chunkEnd.getDate() + 29); // 30 days range
        
        let nextStart = new Date(chunkEnd);
        nextStart.setDate(nextStart.getDate() + 1);

        if (chunkEnd >= end) {
            chunks.push({ start: formatDateForApi(current, false), end: formatDateForApi(end, true) });
            break;
        } else {
            chunks.push({ start: formatDateForApi(current, false), end: formatDateForApi(chunkEnd, true) });
        }
        current = nextStart;
    }
    return chunks;
};

const GAS_SCRIPT_CODE = `// ================= [설정 영역] =================
// 1. 나라장터 API 키 (Decoded Key)를 아래 따옴표 안에 입력하세요.
var NARA_API_KEY = "여기에_API_KEY_입력"; 

// 2. 리포트를 받을 이메일 주소 (매일 아침 8시 발송)
var RECIPIENT_EMAIL = "sunny.kwon@modulabs.co.kr"; 

// 3. 검색할 키워드 (쉼표로 구분)
var SEARCH_KEYWORDS = "인공지능, AI, 교육, 디지털";
// =============================================

function doPost(e) {
  // [기능 1] 웹에서 버튼 클릭 시 구글 시트로 데이터 내보내기
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return ContentService.createTextOutput(JSON.stringify({result: "error", message: "Server Busy"}));

  try {
    var data = e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : e.parameter;
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(["공고번호", "공고명", "수요기관", "공고게시일", "제출종료일", "추정가격", "AI점수", "매칭팀", "AI분석내용", "링크"]);
    }
    
    var rows = data.rows;
    if (Array.isArray(rows) && rows.length > 0) {
       rows.forEach(function(row) { sheet.appendRow(row); });
       return ContentService.createTextOutput(JSON.stringify({result: "success", count: rows.length})).setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({result: "success", count: 0})).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({result: "error", message: err.toString()})).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function sendDailyReport() {
  // [기능 2] 매일 아침 실행되는 이메일 리포트 발송 (KST 기준)
  // 트리거 설정: [트리거] -> [트리거 추가] -> 함수: sendDailyReport, 이벤트: 시간 기반 / 일 단위 / 오전 8시~9시
  
  if (NARA_API_KEY === "여기에_API_KEY_입력" || !NARA_API_KEY) {
    Logger.log("API KEY가 설정되지 않았습니다.");
    return;
  }

  // 한국 시간(KST, GMT+9) 기준 날짜 생성
  var now = new Date();
  var dateStr = Utilities.formatDate(now, "GMT+9", "yyyyMMdd");
  var displayDate = Utilities.formatDate(now, "GMT+9", "yyyy-MM-dd");
  
  // 나라장터 API 호출 URL 구성
  var url = "https://apis.data.go.kr/1230000/ad/BidPublicInfoService/getBidPblancListInfoServcPPSSrch";
  var query = "?ServiceKey=" + encodeURIComponent(NARA_API_KEY) + 
              "&numOfRows=50&pageNo=1&type=json" +
              "&inqryDiv=1" + 
              "&inqryBgnDt=" + dateStr + "0000" + 
              "&inqryEndDt=" + dateStr + "2359" +
              "&bidNtceNm=" + encodeURIComponent(SEARCH_KEYWORDS);
              
  try {
    var response = UrlFetchApp.fetch(url + query, { muteHttpExceptions: true });
    var json = JSON.parse(response.getContentText());
    var items = [];
    
    if (json.response && json.response.body && json.response.body.items) {
       items = json.response.body.items;
       if (!Array.isArray(items)) items = [items];
    }
    
    if (items.length > 0) {
      var subject = "[NaraBot] 일일 입찰 공고 리포트 (" + displayDate + ")";
      var htmlBody = "<h2 style='color:#2563eb;'>오늘(" + displayDate + ")의 입찰 공고 (" + items.length + "건)</h2><hr/><ul style='padding-left:20px;'>";
      
      items.forEach(function(item) {
         var price = item.presmptPrce ? Number(item.presmptPrce).toLocaleString() + "원" : "미정";
         
         // 마감일 계산: 보증서접수, 입찰서제출, 참가자격등록 중 가장 빠른 날짜
         var dates = [item.bidWrrntyRcptClseDt, item.bidClseDt, item.bidPrtcptRegstClseDt]
             .filter(function(d){ return d && d.length >= 8; }).sort();
         var deadline = dates.length > 0 ? dates[0] : "-";

         htmlBody += "<li style='margin-bottom:15px;'>" +
                     "<strong style='font-size:14px;'>" + item.bidNtceNm + "</strong><br/>" +
                     "<span style='color:#666; font-size:12px;'>" + (item.dminsttNm || "-") + " | 금액: " + price + " | 마감: " + deadline + "</span><br/>" + 
                     "<a href='" + item.bidNtceDtlUrl + "' style='color:#2563eb; font-size:12px; text-decoration:none;'>👉 공고 바로가기</a>" +
                     "</li>";
      });
      htmlBody += "</ul><br/><p style='color:#888; font-size:12px;'>* 본 메일은 Google Apps Script에 의해 매일 아침 자동 발송됩니다.</p>";
      
      MailApp.sendEmail({
        to: RECIPIENT_EMAIL,
        subject: subject,
        htmlBody: htmlBody
      });
      Logger.log("Email sent to " + RECIPIENT_EMAIL);
    } else {
      Logger.log("No items found today.");
    }
  } catch (e) {
    Logger.log("Error: " + e.toString());
  }
}`;

const App: React.FC = () => {
  // Main View State
  const [view, setView] = useState<ViewState | 'main' | 'explorer'>('main');
  const [config, setAppConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [presets, setPresets] = useState<SavedPreset[]>([]);
  
  // Settings State (Kept for compatibility with storage utils, but UI removed)
  const [defaultSearchConfig, setDefaultSearchConfig] = useState<DefaultSearchSettings>(() => {
      return loadDefaultSearchSettings() || {
          defaultKeywords: '',
          defaultAgency: '',
          defaultExclude: ''
      };
  });

  // Major Data State
  const [majorAgencies, setMajorAgencies] = useState<string[]>([]);
  const [majorKeywords, setMajorKeywords] = useState<string[]>([]);
  const [excludedKeywords, setExcludedKeywords] = useState<string[]>([]);
  const [companyInfo, setCompanyInfo] = useState<string>('');
  const [companyUrl, setCompanyUrl] = useState<string>('');
  
  // Checkbox State for Search
  const [useMajorAgencies, setUseMajorAgencies] = useState(false);
  const [useMajorKeywords, setUseMajorKeywords] = useState(false);
  const [useExcludedKeywords, setUseExcludedKeywords] = useState(true);

  // Sorting State - Default changed to 'relevance'
  const [sortOption, setSortOption] = useState<string>('relevance');

  // Controllers for stopping analysis
  const abortControllers = useRef<Map<string, boolean>>(new Map());

  // Toast State
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Auto Export Loading State
  const [isExporting, setIsExporting] = useState(false);
  const [showGasGuide, setShowGasGuide] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now();
      setToasts(prev => [...prev, { id, message, type }]);
      setTimeout(() => {
          setToasts(prev => prev.filter(t => t.id !== id));
      }, 4000); // Hide after 4 seconds
  };

  // --- Initialization Helpers ---
  const getInitialSearchSettings = () => {
      const userDefaults = loadDefaultSearchSettings();
      const lastUsed = loadSearchSettings();
      const settings = lastUsed || userDefaults;
      
      if (!settings) return null;

      return {
          keywords: (settings as any).includeKeywords ?? (settings as any).defaultKeywords ?? '',
          agency: (settings as any).demandInstitution ?? (settings as any).defaultAgency ?? '',
          exclude: (settings as any).excludeKeywords ?? (settings as any).defaultExclude ?? ''
      };
  };

  const [keywordInput, setKeywordInput] = useState(() => getInitialSearchSettings()?.keywords || '');
  const [agencyInput, setAgencyInput] = useState(() => getInitialSearchSettings()?.agency || '');
  const [excludeInput, setExcludeInput] = useState(() => getInitialSearchSettings()?.exclude || '');

  // Initialize params
  const getDefaultParams = () => {
    const defaultEndpoint = ENDPOINTS.find(e => e.id === 'getBidPblancListInfoServc') || ENDPOINTS[0];
    const initialParams = [...defaultEndpoint.defaultParams];

    const today = new Date();
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(today.getMonth() - 1);

    const baseParams = initialParams.map(p => {
      if (p.key === 'inqryBgnDt') return { ...p, value: formatDateForApi(oneMonthAgo, false) };
      if (p.key === 'inqryEndDt') return { ...p, value: formatDateForApi(today, true) };
      if (p.key === 'numOfRows') return { ...p, value: '50' };
      return p;
    });

    if (!baseParams.some(p => p.key === '_excludeKeywords')) {
      baseParams.push({ key: '_excludeKeywords', value: '', description: '제외어 (클라이언트 필터)', required: false });
    }
    if (!baseParams.some(p => p.key === 'dminsttNm')) {
      baseParams.push({ key: 'dminsttNm', value: '', description: '수요기관명', required: false });
    }

    return baseParams;
  };

  const [params, setParams] = useState<ApiParameter[]>(() => {
    const defaults = getDefaultParams();
    const initialSettings = getInitialSearchSettings();

    if (initialSettings) {
        return defaults.map(p => {
             if (p.key === 'bidNtceNm') return { ...p, value: initialSettings.keywords };
             if (p.key === 'dminsttNm') return { ...p, value: initialSettings.agency };
             if (p.key === '_excludeKeywords') return { ...p, value: initialSettings.exclude };
             return p;
        });
    }
    return defaults;
  });

  const [selectedEndpointIds, setSelectedEndpointIds] = useState<string[]>(['getBidPblancListInfoServc']);
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [results, setResults] = useState<FetchResult[] | null>(null);
  
  // UI State
  const [activeTab, setActiveTab] = useState<'all' | 'analyzed' | 'bookmarked'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'json'>('table'); 
  
  // AI & Bookmarks
  const [analysisResults, setAnalysisResults] = useState<Record<string, AiAnalysisResult>>({});
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Settings Edit State
  const [newAgency, setNewAgency] = useState('');
  const [newKeyword, setNewKeyword] = useState('');
  const [newExcludeKeyword, setNewExcludeKeyword] = useState('');

  // Effects
  useEffect(() => {
    const loaded = loadConfig();
    setAppConfig(loaded);
    console.log("Config loaded. Gemini Key present:", !!loaded.geminiApiKey);

    setPresets(loadPresets());
    
    // Load Extended Settings
    setMajorAgencies(loadMajorAgencies());
    setMajorKeywords(loadMajorKeywords());
    setExcludedKeywords(loadExcludedKeywords());
    setCompanyInfo(loadCompanyInfo());
    setCompanyUrl(loadCompanyUrl());

    const savedBookmarks = loadBookmarks();
    setBookmarks(savedBookmarks);
    
    const restoredAnalysis: Record<string, AiAnalysisResult> = {};
    let hasRestored = false;
    savedBookmarks.forEach((b: any) => {
        if (b._analysis) {
            restoredAnalysis[b.bidNtceNo] = b._analysis;
            hasRestored = true;
        }
    });
    if (hasRestored) {
        setAnalysisResults(prev => ({ ...prev, ...restoredAnalysis }));
    }
  }, []);

  // Sync inputs to params
  useEffect(() => {
    setParams(prev => prev.map(p => {
        if (p.key === 'bidNtceNm') return { ...p, value: keywordInput };
        if (p.key === 'dminsttNm') return { ...p, value: agencyInput };
        if (p.key === '_excludeKeywords') return { ...p, value: excludeInput };
        return p;
    }));
  }, [keywordInput, agencyInput, excludeInput]);

  // Persist Search Settings
  useEffect(() => {
     const includeParam = params.find(p => p.key === 'bidNtceNm');
     const excludeParam = params.find(p => p.key === '_excludeKeywords');
     const demandParam = params.find(p => p.key === 'dminsttNm');
     
     if (includeParam) {
         saveSearchSettings({
             includeKeywords: includeParam.value,
             excludeKeywords: excludeParam ? excludeParam.value : '',
             demandInstitution: demandParam ? demandParam.value : ''
         });
     }
  }, [params]);

  // --- Param Helpers ---
  const updateParamByKey = (key: string, value: string) => {
    setParams(currentParams => currentParams.map(p => p.key === key ? { ...p, value } : p));
  };
  
  const updateParamByIndex = (index: number, field: keyof ApiParameter, value: any) => {
    const newParams = [...params];
    newParams[index] = { ...newParams[index], [field]: value };
    setParams(newParams);
  };

  const addParam = () => {
    setParams([...params, { key: '', value: '', description: '사용자 추가', required: false }]);
  };

  const removeParam = (index: number) => {
    const newParams = params.filter((_, i) => i !== index);
    setParams(newParams);
  };

  const getParamValue = (key: string) => params.find(p => p.key === key)?.value || '';

  const applyDefaultSettings = () => {
    const defaults = loadDefaultSearchSettings();
    if (!defaults) {
        alert("저장된 기본값이 없습니다. 설정 메뉴에서 먼저 저장해주세요.");
        return;
    }
    setKeywordInput(defaults.defaultKeywords);
    setAgencyInput(defaults.defaultAgency);
    setExcludeInput(defaults.defaultExclude);
    setUseMajorAgencies(false);
    setUseMajorKeywords(false);
    setUseExcludedKeywords(true);
  };

  const setDatePreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    updateParamByKey('inqryBgnDt', formatDateForApi(start, false));
    updateParamByKey('inqryEndDt', formatDateForApi(end, true));
  };

  const handleDateChange = (type: 'start' | 'end', inputValue: string) => {
    if (!inputValue) {
       updateParamByKey(type === 'start' ? 'inqryBgnDt' : 'inqryEndDt', '');
       return;
    }
    const cleanDate = inputValue.replace(/-/g, '');
    const timeSuffix = type === 'end' ? '2359' : '0000';
    updateParamByKey(type === 'start' ? 'inqryBgnDt' : 'inqryEndDt', `${cleanDate}${timeSuffix}`);
  };

  const toggleEndpoint = (id: string) => {
      setSelectedEndpointIds(prev => {
          if (prev.includes(id)) return prev.filter(x => x !== id);
          return [...prev, id];
      });
  };

  // --- Setting CRUD Handlers ---
  const handleAddMajorAgency = () => {
    if (!newAgency.trim()) return;
    const updated = [...majorAgencies, newAgency.trim()];
    setMajorAgencies(updated);
    saveMajorAgencies(updated);
    setNewAgency('');
  };
  const handleDeleteMajorAgency = (index: number) => {
    const updated = majorAgencies.filter((_, i) => i !== index);
    setMajorAgencies(updated);
    saveMajorAgencies(updated);
  };

  const handleAddMajorKeyword = () => {
    if (!newKeyword.trim()) return;
    const updated = [...majorKeywords, newKeyword.trim()];
    setMajorKeywords(updated);
    saveMajorKeywords(updated);
    setNewKeyword('');
  };
  const handleDeleteMajorKeyword = (index: number) => {
    const updated = majorKeywords.filter((_, i) => i !== index);
    setMajorKeywords(updated);
    saveMajorKeywords(updated);
  };

  const handleAddExcludedKeyword = () => {
    if (!newExcludeKeyword.trim()) return;
    const updated = [...excludedKeywords, newExcludeKeyword.trim()];
    setExcludedKeywords(updated);
    saveExcludedKeywords(updated);
    setNewExcludeKeyword('');
  };
  const handleDeleteExcludedKeyword = (index: number) => {
    const updated = excludedKeywords.filter((_, i) => i !== index);
    setExcludedKeywords(updated);
    saveExcludedKeywords(updated);
  };

  const handleSaveCompanyInfo = () => {
    saveCompanyInfo(companyInfo);
    saveCompanyUrl(companyUrl);
    showToast('매칭 기업 정보가 저장되었습니다.', 'success');
  };


  // --- Export Functions ---
  const getExportData = () => {
      return bookmarks.map(item => {
          const analysis = analysisResults[item.bidNtceNo] || {} as Partial<AiAnalysisResult>;
          // Normalize price
          const price = item.presmptPrce ? Number(item.presmptPrce).toLocaleString() : '';
          
          // Format Dates as YYYY-MM-DD
          const date = item.bidNtceDt && item.bidNtceDt.length >= 8 
            ? `${item.bidNtceDt.substring(0,4)}-${item.bidNtceDt.substring(4,6)}-${item.bidNtceDt.substring(6,8)}` 
            : item.bidNtceDt || '';
            
          // New Deadline Logic: Earliest of the 3 dates
          const deadlines = [item.bidWrrntyRcptClseDt, item.bidClseDt, item.bidPrtcptRegstClseDt]
            .filter(d => d && d.trim().length >= 8).sort();
          const rawEndDate = deadlines.length > 0 ? deadlines[0] : '';
          
          const endDate = rawEndDate && rawEndDate.length >= 8 
            ? `${rawEndDate.substring(0,4)}-${rawEndDate.substring(4,6)}-${rawEndDate.substring(6,8)}` 
            : '';
          
          // Clean Report Data: Remove '*' and combine Strength/Risk if structured
          let aiReport = '';
          if (analysis.strategy || analysis.risk) {
              const str = analysis.strategy ? `[강점]\n${analysis.strategy}` : '';
              const rsk = analysis.risk ? `[리스크]\n${analysis.risk}` : '';
              aiReport = `${str}\n\n${rsk}`.trim();
          } else {
              // Fallback to legacy reason or streaming text
              aiReport = analysis.streamingText || analysis.reason || '';
          }

          // Remove Asterisks and Clean
          aiReport = aiReport.replace(/\*/g, '').replace(/```json[\s\S]*```/i, '').trim();
          
          return {
              no: item.bidNtceNo || '',
              title: item.bidNtceNm || '',
              agency: item.dminsttNm || '',
              date: date,
              endDate: endDate,
              price: price,
              aiScore: analysis.score ? `${analysis.score}` : '0',
              aiTeam: analysis.matchingTeam || '',
              aiReport: aiReport, // Full cleaned report content
              url: item.bidNtceDtlUrl || ''
          };
      });
  };

  const handleAutoExportToSheet = async () => {
      if (bookmarks.length === 0) {
          showToast('내보낼 북마크가 없습니다.', 'error');
          return;
      }
      if (!config.googleSheetWebhookUrl) {
          showToast('구글 시트 연동 URL이 설정되지 않았습니다. 설정 메뉴를 확인하세요.', 'error');
          return;
      }

      setIsExporting(true);
      const data = getExportData();
      // Transform object array to 2D array for GAS
      const rows = data.map(d => [d.no, d.title, d.agency, d.date, d.endDate, d.price, d.aiScore, d.aiTeam, d.aiReport, d.url]);

      try {
          // Use no-cors to avoid browser blocking the request due to opaque response from GAS
          // Limitation: We cannot read the response, so we assume success if no network error.
          await fetch(config.googleSheetWebhookUrl, {
              method: 'POST',
              mode: 'no-cors',
              redirect: 'follow',
              headers: {
                  'Content-Type': 'text/plain;charset=utf-8', // Ensure correct charset
              },
              body: JSON.stringify({ rows: rows })
          });
          
          showToast('✅ 전송 요청 완료! (데이터가 안보이면 GAS 실행로그를 확인하세요)', 'success');
      } catch (e) {
          console.error("Auto export error", e);
          showToast('❌ 전송 실패: 설정된 URL을 확인해주세요.', 'error');
      } finally {
          setIsExporting(false);
      }
  };

  const handleOpenGoogleSheet = async () => {
      if (bookmarks.length === 0) {
          showToast('내보낼 북마크가 없습니다.', 'error');
          return;
      }

      // 1. HTML Format Construction (Rich Text for Sheets)
      const headers = ['공고번호', '공고명', '수요기관', '공고게시일', '제출종료일', '추정가격', 'AI점수', '매칭팀', 'AI분석내용', '링크'];
      
      let html = `<meta charset="utf-8"><table border="1" style="border-collapse:collapse; font-family: sans-serif;">
        <thead style="background-color:#f3f4f6;">
          <tr>${headers.map(h => `<th style="padding:8px; border:1px solid #ddd; background-color:#e5e7eb; font-weight:bold;">${h}</th>`).join('')}</tr>
        </thead>
        <tbody>`;

      const data = getExportData();
      data.forEach(d => {
          // Escape HTML for safety in simple construction
          const safeReport = d.aiReport.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
          
          html += `<tr>
            <td style="mso-number-format:'@'">${d.no}</td>
            <td>${d.title}</td>
            <td>${d.agency}</td>
            <td style="mso-number-format:'yyyy-mm-dd'">${d.date}</td>
            <td style="mso-number-format:'yyyy-mm-dd'">${d.endDate}</td>
            <td>${d.price}</td>
            <td>${d.aiScore}</td>
            <td>${d.aiTeam}</td>
            <td style="white-space:pre-wrap;">${safeReport}</td>
            <td><a href="${d.url}">링크</a></td>
          </tr>`;
      });
      html += '</tbody></table>';

      // 2. Plain Text Format (Fallback)
      const tsvRows = data.map(d => [
          d.no, d.title, d.agency, d.date, d.endDate, d.price, d.aiScore, d.aiTeam, d.aiReport.replace(/\n/g, ' '), d.url
      ].join('\t'));
      const tsv = [headers.join('\t'), ...tsvRows].join('\n');

      try {
          // Attempt to write HTML and Text to clipboard
          const clipboardItem = new ClipboardItem({
              'text/html': new Blob([html], { type: 'text/html' }),
              'text/plain': new Blob([tsv], { type: 'text/plain' })
          });
          
          await navigator.clipboard.write([clipboardItem]);
          
          // Show the Guide Modal instead of window.confirm
          setIsExportModalOpen(true);

      } catch (err) {
          console.error('Clipboard write failed:', err);
          // Fallback for older browsers
          navigator.clipboard.writeText(tsv).then(() => {
              setIsExportModalOpen(true);
          }).catch(() => {
             showToast('⚠️ 복사에 실패했습니다. 권한을 확인해주세요.', 'error');
          });
      }
  };

  const handleConfirmExport = () => {
      const targetUrl = config.targetSheetUrl || 'https://sheets.new';
      window.open(targetUrl, '_blank');
      setIsExportModalOpen(false);
  };

  const handleDownloadCsv = () => {
      if (bookmarks.length === 0) {
          showToast('내보낼 북마크가 없습니다.', 'error');
          return;
      }
      const data = getExportData();
      const headers = ['공고번호', '공고명', '수요기관', '공고게시일', '제출종료일', '추정가격', 'AI점수', '매칭팀', 'AI분석내용', '링크'];
      
      const rows = data.map(d => [
          `"${d.no}"`, `"${d.title.replace(/"/g, '""')}"`, `"${d.agency}"`, d.date, d.endDate, `"${d.price}"`, 
          d.aiScore, `"${d.aiTeam}"`, `"${d.aiReport.replace(/"/g, '""')}"`, d.url
      ].join(','));

      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n'); // BOM for Excel
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `nara_bookmarks_${new Date().toISOString().slice(0,10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('CSV 파일이 다운로드되었습니다.', 'success');
  };


  // --- API Fetch Logic (Main Search) ---
  const parseSearchTerms = (value: string) => {
    if (!value || !value.trim()) return [];
    return value.split(',').map(group => {
      const cleanGroup = group.trim();
      const terms = cleanGroup.split(/\s+/).filter(t => t);
      return { primary: terms[0], allTerms: terms };
    }).filter(g => g.primary);
  };

  const handleFetch = async (overrideParams?: ApiParameter[]) => {
    const currentParams = overrideParams || params;
    
    let bidVal = currentParams.find(p => p.key === 'bidNtceNm')?.value || '';
    let agencyVal = currentParams.find(p => p.key === 'dminsttNm')?.value || '';
    let excludeVal = currentParams.find(p => p.key === '_excludeKeywords')?.value || '';
    const bgnDate = currentParams.find(p => p.key === 'inqryBgnDt')?.value || '';
    const endDate = currentParams.find(p => p.key === 'inqryEndDt')?.value || '';

    // MERGE LOGIC: If checkboxes checked, append major lists to search params
    if (useMajorKeywords && majorKeywords.length > 0) {
        const addition = majorKeywords.join(',');
        bidVal = bidVal ? `${bidVal},${addition}` : addition;
    }

    if (useMajorAgencies && majorAgencies.length > 0) {
        const addition = majorAgencies.join(',');
        agencyVal = agencyVal ? `${agencyVal},${addition}` : addition;
    }
    
    if (useExcludedKeywords && excludedKeywords.length > 0) {
        const addition = excludedKeywords.join(' ');
        excludeVal = excludeVal ? `${excludeVal} ${addition}` : addition;
    }
    
    const endpointId = 'getBidPblancListInfoServc';
    const endpoint = ENDPOINTS.find(e => e.id === endpointId);
    if (!endpoint) return;

    let effectivePath = endpoint.path;
    if (bidVal || agencyVal) {
        effectivePath = '/getBidPblancListInfoServcPPSSrch';
    }

    setLoading(true);
    setGlobalError(null);
    setResults(null);
    setCurrentPage(1);
    setActiveTab('all');

    try {
        const bidGroups = parseSearchTerms(bidVal || '');
        const agencyGroups = parseSearchTerms(agencyVal || '');
        const baseApiParams = currentParams.filter(p => 
            p.key !== 'bidNtceNm' && p.key !== 'dminsttNm' && p.key !== '_excludeKeywords' && p.key !== 'inqryBgnDt' && p.key !== 'inqryEndDt'
        );

        // Handle Date Splitting (API often limits to 1 month range)
        const dateChunks = splitDateRange(bgnDate, endDate);
        
        let combinations: Array<{ 
            bidTerm?: string, 
            agencyTerm?: string, 
            dateStart: string, 
            dateEnd: string,
            bidFilter?: string[], 
            agencyFilter?: string[] 
        }> = [];

        // Build Combinations loop (Keywords * Agencies * DateChunks)
        const generateCombos = (bg?: any, ag?: any) => {
            return dateChunks.map(chunk => ({
                bidTerm: bg?.primary,
                agencyTerm: ag?.primary,
                bidFilter: bg?.allTerms,
                agencyFilter: ag?.allTerms,
                dateStart: chunk.start,
                dateEnd: chunk.end
            }));
        };

        if (bidGroups.length > 0 && agencyGroups.length > 0) {
            for (const bg of bidGroups) {
                for (const ag of agencyGroups) {
                    combinations.push(...generateCombos(bg, ag));
                }
            }
        } else if (bidGroups.length > 0) {
            for (const bg of bidGroups) {
                combinations.push(...generateCombos(bg, undefined));
            }
        } else if (agencyGroups.length > 0) {
            for (const ag of agencyGroups) {
                combinations.push(...generateCombos(undefined, ag));
            }
        } else {
            // No specific keywords, just date search
            combinations.push(...generateCombos(undefined, undefined));
        }

        const promises = combinations.map(async (combo) => {
            const searchParams = [...baseApiParams];
            // Add params for this specific combination
            searchParams.push({ key: 'inqryBgnDt', value: combo.dateStart, description: '', required: true });
            searchParams.push({ key: 'inqryEndDt', value: combo.dateEnd, description: '', required: true });
            
            if (combo.bidTerm) searchParams.push({ key: 'bidNtceNm', value: combo.bidTerm, description: '', required: false });
            if (combo.agencyTerm) searchParams.push({ key: 'dminsttNm', value: combo.agencyTerm, description: '', required: false });

            const res = await fetchApiData(effectivePath, searchParams, config);
            let items = res?.response?.body?.items;
            if (!items) return { items: [], header: res?.response?.header };
            if (!Array.isArray(items)) items = [items];

            const filtered = items.filter((item: any) => {
                const title = (item.bidNtceNm || '').toLowerCase();
                const agency = (item.dminsttNm || '').toLowerCase();
                const matchBid = !combo.bidFilter || combo.bidFilter.every(k => title.includes(k.toLowerCase()));
                const matchAgency = !combo.agencyFilter || combo.agencyFilter.every(k => agency.includes(k.toLowerCase()));
                return matchBid && matchAgency;
            });

            return { items: filtered, header: res?.response?.header };
        });

        // Use allSettled to prevent one failed request from failing the whole search
        const resultsSettled = await Promise.allSettled(promises);
        
        // Filter out rejected requests and map to value
        const results = resultsSettled
            .filter(res => res.status === 'fulfilled')
            .map(res => (res as PromiseFulfilledResult<{items: any[], header: any}>).value);

        // Check if all failed (Optional)
        if (results.length === 0 && promises.length > 0) {
             const errors = resultsSettled.filter(r => r.status === 'rejected').map(r => (r as PromiseRejectedResult).reason);
             if(errors.length > 0) throw new Error(errors[0]?.message || "All requests failed");
        }

        let finalItems: any[] = [];
        let finalHeader = null;
        const seen = new Set();
        
        for (const res of results) {
            if (res?.header && !finalHeader) finalHeader = res.header;
            for (const item of res.items) {
                const uniqueKey = `${item.bidNtceNo}-${item.bidNtceOrd || '0'}`;
                if (!seen.has(uniqueKey)) {
                    seen.add(uniqueKey);
                    finalItems.push(item);
                }
            }
        }

        // Apply Exclusion Filter
        if (excludeVal) {
            const excludeWords = excludeVal.split(/[\s,]+/).filter(k => k.trim());
            finalItems = finalItems.filter((item: any) => {
                const title = item.bidNtceNm || '';
                return !excludeWords.some(word => title.includes(word));
            });
        }

        finalItems.sort((a: any, b: any) => {
            const dateA = a.bidNtceDt || '';
            const dateB = b.bidNtceDt || '';
            return dateB.localeCompare(dateA);
        });

        const fetchResult: FetchResult = {
            endpointId: endpointId,
            endpointName: endpoint.name,
            data: {
                response: {
                    header: finalHeader,
                    body: { items: finalItems, totalCount: finalItems.length }
                }
            },
            error: null
        };

        setResults([fetchResult]);
        
    } catch (err: any) {
        setGlobalError(err.message);
    } finally {
        setLoading(false);
    }
  };

  // --- API Fetch Logic (Advanced Explorer) ---
  const handleAdvancedFetch = async () => {
    if (selectedEndpointIds.length === 0) {
      setGlobalError("Endpoint를 선택해주세요.");
      return;
    }
    setLoading(true);
    setGlobalError(null);
    setResults(null);

    try {
      const promises = selectedEndpointIds.map(async (id) => {
        const endpoint = ENDPOINTS.find(e => e.id === id);
        if (!endpoint) return null;
        
        const res = await fetchApiData(endpoint.path, params, config);
        
        return {
            endpointId: id,
            endpointName: endpoint.name,
            data: res,
            error: null
        };
      });
      
      const fetched = await Promise.all(promises);
      setResults(fetched as any);
      
    } catch (e: any) {
        setGlobalError(e.message);
    } finally {
        setLoading(false);
    }
  };


  // --- AI Logic with Streaming ---
  const handleStopAnalysis = useCallback((bidNtceNo: string) => {
      if (abortControllers.current.has(bidNtceNo)) {
          abortControllers.current.set(bidNtceNo, true); // Set abort flag
          setAnalysisResults(prev => ({
              ...prev,
              [bidNtceNo]: { ...prev[bidNtceNo], status: 'stopped', streamingText: prev[bidNtceNo].streamingText + '\n[분석 중단됨]' }
          }));
      }
  }, []);

  const analyzeItemWithGemini = useCallback(async (item: any): Promise<void> => {
    let userKey = config.geminiApiKey ? config.geminiApiKey.trim() : '';
    const envKey = process.env.API_KEY ? process.env.API_KEY.trim() : '';
    
    if (!userKey && DEFAULT_CONFIG.geminiApiKey) {
        userKey = DEFAULT_CONFIG.geminiApiKey;
    }
    
    const apiKey = userKey || envKey;
    
    if (!apiKey) {
      showToast("AI 분석을 위한 API Key가 없습니다. 설정 메뉴를 확인하세요.", 'error');
      return;
    }
    
    setExpandedRowId(item.bidNtceNo); 

    abortControllers.current.set(item.bidNtceNo, false);

    setAnalysisResults(prev => ({
        ...prev,
        [item.bidNtceNo]: { 
            bidNtceNo: item.bidNtceNo, 
            score: 0, 
            reason: '', 
            matchingTeam: '', 
            strategy: '',
            risk: '', 
            keywords: [], 
            status: 'loading',
            streamingText: '분석 시작...' 
        }
    }));

    const ai = new GoogleGenAI({ apiKey: apiKey });
    const contextInfo = companyInfo || "기업 정보가 설정되지 않았습니다.";
    
    // REINFORCED PROMPT: Persona + Constraints + Strict JSON Output
    const prompt = `
    You are a professional bid analyst for a Korean company.
    Analyze the [Bid Info] against the [Company Info] and provide a strategic assessment.
    
    **LANGUAGE CONSTRAINT**: THE ENTIRE OUTPUT MUST BE IN KOREAN (HANGUL).
    If any term is in English, translate it to Korean or provide the Korean equivalent.

    [Company Info]
    ${contextInfo}

    [Bid Info]
    Title: ${item.bidNtceNm}
    Agency: ${item.dminsttNm}
    Price: ${item.presmptPrce}

    **OUTPUT FORMAT**:
    Return ONLY a raw JSON object. 
    - Do NOT use Markdown formatting (no \`\`\`json).
    - Do NOT use asterisks (*).
    - Ensure valid JSON syntax.

    Required JSON Structure:
    {
      "score": (Integer 1-5, higher is better fit),
      "reason": (String, 1 line summary in Korean),
      "matching_team": (String, Best matching team name from Company Info, or "ETC"),
      "strength_analysis": (String, Detailed explanation of strengths/opportunities in Korean),
      "risk_analysis": (String, Detailed explanation of risks/weaknesses in Korean),
      "keywords": (Array of Strings, Top 3 keywords in Korean)
    }
    `;

    try {
      const responseStream = await ai.models.generateContentStream({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          maxOutputTokens: 8192,
          responseMimeType: 'application/json', // Force JSON to ensure completion
        }
      });

      let fullText = '';
      
      for await (const chunk of responseStream) {
          if (abortControllers.current.get(item.bidNtceNo)) {
              return; 
          }
          const chunkText = chunk.text; 
          fullText += chunkText;
          
          // Provide visual feedback during stream (raw json)
          setAnalysisResults(prev => ({
             ...prev,
             [item.bidNtceNo]: {
                 ...prev[item.bidNtceNo],
                 streamingText: fullText
             }
          }));
      }

      // Parse Final JSON
      let result;
      try {
          result = JSON.parse(fullText);
      } catch (e) {
          console.warn("JSON parse failed", e);
          // Try basic cleanup if direct parse fails
          const cleaned = fullText.replace(/```json/g, '').replace(/```/g, '').trim();
          try { result = JSON.parse(cleaned); } catch (e2) {}
      }

      if (!result) {
          result = {
              score: 0, 
              reason: "분석 실패 (형식 오류)",
              matching_team: "ETC",
              keywords: []
          };
      }
      
      const newAnalysis: AiAnalysisResult = {
        bidNtceNo: item.bidNtceNo,
        score: result.score || 0,
        reason: result.reason || '',
        matchingTeam: result.matching_team || 'ETC',
        // Map JSON fields to internal model
        strategy: result.strength_analysis || '',
        risk: result.risk_analysis || '',
        keywords: Array.isArray(result.keywords) ? result.keywords : [],
        status: 'done',
        streamingText: fullText 
      };

      setAnalysisResults(prev => ({ ...prev, [item.bidNtceNo]: newAnalysis }));
      
      const currentBookmarks = loadBookmarks();
      // FIX: Strict check using Ord to prevent ghost bookmarks
      const isBookmarked = currentBookmarks.some((b: any) => 
          b.bidNtceNo === item.bidNtceNo && 
          String(b.bidNtceOrd || '00') === String(item.bidNtceOrd || '00')
      );
      
      if (isBookmarked) {
          const newBookmarks = currentBookmarks.map((b: any) => 
             (b.bidNtceNo === item.bidNtceNo && String(b.bidNtceOrd || '00') === String(item.bidNtceOrd || '00')) 
             ? { ...b, _analysis: newAnalysis } : b
          );
          setBookmarks(newBookmarks);
          localStorage.setItem('nara_api_bookmarks', JSON.stringify(newBookmarks));
      }

    } catch (e: any) {
      console.error("Gemini Analysis Error:", e);
      let errorMessage = e.message;
      if (e.message.includes('429')) errorMessage = "요청 한도 초과 (429) - 잠시 후 다시 시도하세요.";
      
      setAnalysisResults(prev => ({
        ...prev,
        [item.bidNtceNo]: { ...prev[item.bidNtceNo], status: 'error', reason: errorMessage }
      }));
    } finally {
        abortControllers.current.delete(item.bidNtceNo);
    }
  }, [config.geminiApiKey, companyInfo]); 

  // --- Bookmark Logic ---
  const handleToggleBookmark = useCallback((item: any) => {
    setAnalysisResults(currentAnalysisResults => {
        const analysis = currentAnalysisResults[item.bidNtceNo];
        const updated = toggleBookmark(item, analysis);
        setBookmarks(updated);
        return currentAnalysisResults; 
    });
  }, []);


  const handleToggleExpand = useCallback((id: string) => {
      setExpandedRowId(prev => prev === id ? null : id);
  }, []);

  // --- Reusable Result List Renderer ---
  const renderResultList = () => {
    if (!results || !results[0]?.data?.response?.body?.items) return null;

    let allItems = results[0].data.response.body.items;
    if (!Array.isArray(allItems)) allItems = [allItems];

    let filteredItems = allItems;
    if (activeTab === 'bookmarked') {
        filteredItems = bookmarks;
    } else if (activeTab === 'analyzed') {
        filteredItems = allItems.filter(item => analysisResults[item.bidNtceNo]?.status === 'done');
    }

    // Apply Sorting
    let sortedItems = [...filteredItems];
    sortedItems.sort((a, b) => {
        switch (sortOption) {
            case 'relevance':
                const getRelevanceScore = (item: any) => {
                    let score = 0;
                    const text = (item.bidNtceNm + item.dminsttNm).toLowerCase();
                    EDUCATION_KEYWORDS.forEach(k => {
                        if (text.includes(k)) score += 10;
                    });
                    return score;
                };
                const scoreA = getRelevanceScore(a);
                const scoreB = getRelevanceScore(b);
                if (scoreA !== scoreB) return scoreB - scoreA;
                return (b.bidNtceDt || '').localeCompare(a.bidNtceDt || '');
            case 'latest':
                return (b.bidNtceDt || '').localeCompare(a.bidNtceDt || '');
            case 'deadline':
                const getEarliestDeadline = (i: any) => {
                     const dates = [i.bidWrrntyRcptClseDt, i.bidClseDt, i.bidPrtcptRegstClseDt]
                        .filter(d => d && d.length >= 8).sort();
                     return dates.length > 0 ? dates[0] : '999999999999';
                };
                return getEarliestDeadline(a).localeCompare(getEarliestDeadline(b));
            case 'price_desc':
                return (Number(b.presmptPrce) || 0) - (Number(a.presmptPrce) || 0);
            case 'price_asc':
                return (Number(a.presmptPrce) || 0) - (Number(b.presmptPrce) || 0);
            default:
                return 0;
        }
    });

    const totalItems = sortedItems.length;
    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const visibleItems = sortedItems.slice(startIndex, startIndex + ITEMS_PER_PAGE);

    const analyzedCount = allItems.filter(item => analysisResults[item.bidNtceNo]?.status === 'done').length;

    return (
        <div className="space-y-4 animate-slide-up">
            <div className="flex flex-col sm:flex-row justify-between items-end sm:items-center gap-4 border-b border-slate-200 pb-2">
                <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
                    <button 
                        onClick={() => { setActiveTab('all'); setCurrentPage(1); }}
                        className={`px-4 py-2 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        <Layers className="w-4 h-4" /> 전체결과 ({allItems.length})
                    </button>
                    {analyzedCount > 0 && (
                        <button 
                            onClick={() => { setActiveTab('analyzed'); setCurrentPage(1); }}
                            className={`px-4 py-2 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'analyzed' ? 'bg-white text-purple-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <Sparkles className="w-4 h-4" /> AI 분석됨
                        </button>
                    )}
                    <button 
                        onClick={() => { setActiveTab('bookmarked'); setCurrentPage(1); }}
                        className={`px-4 py-2 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'bookmarked' ? 'bg-white text-yellow-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        <Star className="w-4 h-4" /> 북마크 ({bookmarks.length})
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    {/* Export Buttons (Only for Bookmarks Tab) */}
                    {activeTab === 'bookmarked' && bookmarks.length > 0 && (
                        <div className="flex items-center gap-2 mr-2 border-r border-slate-200 pr-4">
                            {/* Auto Export Button (Google Apps Script) */}
                            {config.googleSheetWebhookUrl && (
                                <button 
                                    onClick={handleAutoExportToSheet}
                                    disabled={isExporting}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg text-xs font-bold transition-colors shadow-sm disabled:opacity-70 mr-2"
                                    title="설정된 구글 시트로 데이터를 자동 전송합니다"
                                >
                                    {isExporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                                    시트 자동 전송
                                </button>
                            )}

                            <button 
                                onClick={handleOpenGoogleSheet}
                                className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white hover:bg-green-700 rounded-lg text-xs font-bold transition-colors shadow-sm"
                                title="데이터를 복사하고 지정된 구글 시트를 엽니다"
                            >
                                <FileSpreadsheet className="w-4 h-4" />
                                {config.googleSheetWebhookUrl ? '직접 열기 (수동)' : '데이터 복사 후 열기'}
                            </button>
                            <span className="text-[10px] text-slate-400 ml-1 hidden sm:inline-block">
                                {!config.googleSheetWebhookUrl && '*붙여넣기(Ctrl+V) 필요'}
                            </span>
                            <button 
                                onClick={handleDownloadCsv}
                                className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-xs font-bold transition-colors border border-slate-200 ml-2"
                                title="CSV 파일 다운로드"
                            >
                                <Download className="w-4 h-4" />
                                CSV 저장
                            </button>
                        </div>
                    )}

                    <ListFilter className="w-4 h-4 text-slate-400" />
                    <select 
                        className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 focus:outline-none focus:border-blue-500 bg-white"
                        value={sortOption}
                        onChange={(e) => { setSortOption(e.target.value); setCurrentPage(1); }}
                    >
                        <option value="relevance">관련성순 (교육우선)</option>
                        <option value="latest">최신순</option>
                        <option value="deadline">마감임박순</option>
                        <option value="price_desc">금액 높은순</option>
                        <option value="price_asc">금액 낮은순</option>
                    </select>
                </div>
            </div>
            
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                {visibleItems.length === 0 ? (
                    <div className="p-10 text-center text-slate-400">
                            {activeTab === 'all' ? '검색 결과가 없습니다.' : 
                            activeTab === 'analyzed' ? 'AI 분석된 항목이 없습니다.' : '북마크한 항목이 없습니다.'}
                    </div>
                ) : (
                    <BidNoticeList 
                        items={visibleItems}
                        analysisResults={analysisResults}
                        bookmarks={bookmarks}
                        expandedRowId={expandedRowId}
                        majorKeywords={majorKeywords}
                        onToggleBookmark={handleToggleBookmark}
                        onAnalyze={analyzeItemWithGemini}
                        onToggleExpand={handleToggleExpand}
                        onStopAnalysis={handleStopAnalysis}
                    />
                )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
                <div className="flex justify-center gap-2 py-4">
                    <button 
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="p-2 border rounded-lg hover:bg-slate-50 disabled:opacity-50"
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span className="flex items-center px-4 font-bold text-slate-600">
                        {currentPage} / {totalPages}
                    </span>
                    <button 
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="p-2 border rounded-lg hover:bg-slate-50 disabled:opacity-50"
                    >
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>
            )}
        </div>
    );
  };

  const renderApiExplorer = () => (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <h2 className="text-xl font-bold mb-4 text-slate-800 flex items-center gap-2">
            <Terminal className="w-5 h-5 text-blue-600"/> API 직접 호출
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-6 border-r border-slate-100 pr-6">
                <div>
                    <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                        <Database className="w-4 h-4 text-slate-400" /> 대상 API 선택
                    </h3>
                    <div className="space-y-2">
                        {ENDPOINTS.map(ep => (
                            <label key={ep.id} className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-all">
                                <div className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center ${selectedEndpointIds.includes(ep.id) ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300'}`}>
                                    {selectedEndpointIds.includes(ep.id) && <Check className="w-3.5 h-3.5" />}
                                </div>
                                <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={selectedEndpointIds.includes(ep.id)}
                                    onChange={() => toggleEndpoint(ep.id)}
                                />
                                <div>
                                    <div className="text-sm font-bold text-slate-800">{ep.name}</div>
                                    <div className="text-xs text-slate-500 mt-0.5 leading-snug">{ep.description}</div>
                                </div>
                            </label>
                        ))}
                    </div>
                </div>
            </div>

            <div className="lg:col-span-2 space-y-6">
                <div>
                     <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                        <Settings className="w-4 h-4 text-slate-400" /> 파라미터 설정
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {params.map((param, idx) => (
                            <div key={idx} className="group relative">
                                <label className="block text-xs font-bold text-slate-500 mb-1 flex justify-between">
                                    <span>{param.description || param.key} <span className="text-slate-300 font-normal">({param.key})</span></span>
                                    {param.required && <span className="text-red-500 text-[10px]">필수</span>}
                                </label>
                                <div className="flex gap-2">
                                     <input
                                        type="text"
                                        className="flex-1 border p-2 rounded-lg text-sm font-mono bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all"
                                        value={param.value}
                                        onChange={(e) => updateParamByIndex(idx, 'value', e.target.value)}
                                        placeholder={param.key}
                                    />
                                    {!['numOfRows', 'pageNo', 'type', 'inqryBgnDt', 'inqryEndDt'].includes(param.key) && (
                                        <button onClick={() => removeParam(idx)} className="text-slate-300 hover:text-red-500 p-2">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                         <button onClick={addParam} className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-lg p-2 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50 transition-all text-sm font-bold">
                            <Plus className="w-4 h-4" /> 파라미터 추가
                        </button>
                    </div>
                </div>

                <div className="flex justify-end pt-4">
                    <button 
                        onClick={handleAdvancedFetch} 
                        disabled={loading}
                        className="px-6 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-200 transition-all flex items-center gap-2"
                    >
                        {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                        API 호출 실행
                    </button>
                </div>
            </div>
        </div>
      </div>

      {globalError && (
          <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 border border-red-100 animate-slide-up">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span className="font-bold">{globalError}</span>
          </div>
      )}

      {results && results.map((res, i) => (
        <div key={i} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden animate-slide-up">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                 <h3 className="font-bold text-slate-800 flex items-center gap-2">
                    <Database className="w-4 h-4 text-blue-500" />
                    {res.endpointName}
                    <span className="text-xs font-normal text-slate-400 font-mono">({res.endpointId})</span>
                 </h3>
                 <div className="flex gap-1 bg-white p-1 rounded-lg border border-slate-200">
                     <button 
                        onClick={() => setViewMode('table')}
                        className={`p-1.5 rounded transition-colors ${viewMode === 'table' ? 'bg-slate-100 text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
                     >
                         <LayoutDashboard className="w-4 h-4" />
                     </button>
                     <button 
                        onClick={() => setViewMode('json')}
                        className={`p-1.5 rounded transition-colors ${viewMode === 'json' ? 'bg-slate-100 text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
                     >
                         <Code className="w-4 h-4" />
                     </button>
                 </div>
            </div>
            {res.error ? (
                <div className="p-8 text-center text-red-500 font-bold">{res.error}</div>
            ) : (
                viewMode === 'table' ? (
                   <DataTable data={res.data?.response?.body?.items} />
                ) : (
                   <JsonViewer data={res.data} />
                )
            )}
        </div>
      ))}
    </div>
  );

  const renderMainSearch = () => {
      // Find date params for binding
      const beginDateParam = params.find(p => p.key === 'inqryBgnDt');
      const endDateParam = params.find(p => p.key === 'inqryEndDt');

      return (
          <div className="space-y-6 max-w-7xl mx-auto">
              {/* Search Filter Section */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      
                      {/* Left: Search Inputs */}
                      <div className="lg:col-span-8 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-1">
                                  <label className="text-xs font-bold text-slate-500 ml-1">공고명 키워드 (쉼표로 구분, 띄어쓰기는 AND)</label>
                                  <div className="relative">
                                      <Search className="absolute left-3 top-2.5 w-5 h-5 text-slate-400" />
                                      <input 
                                          type="text" 
                                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all text-sm font-medium"
                                          placeholder="예: 인공지능, AI 교육 (엔터키로 검색)"
                                          value={keywordInput}
                                          onChange={(e) => setKeywordInput(e.target.value)}
                                          onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
                                      />
                                  </div>
                              </div>
                              <div className="space-y-1">
                                  <label className="text-xs font-bold text-slate-500 ml-1">수요기관 (선택)</label>
                                  <div className="relative">
                                      <Building2 className="absolute left-3 top-2.5 w-5 h-5 text-slate-400" />
                                      <input 
                                          type="text" 
                                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all text-sm font-medium"
                                          placeholder="예: 정보통신산업진흥원"
                                          value={agencyInput}
                                          onChange={(e) => setAgencyInput(e.target.value)}
                                          onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
                                      />
                                  </div>
                              </div>
                          </div>

                          <div className="space-y-1">
                                <label className="text-xs font-bold text-slate-500 ml-1 flex justify-between">
                                    <span>제외 키워드 (결과 내 재검색)</span>
                                    <span className="text-[10px] text-slate-400 font-normal">* 검색 결과에서 해당 단어가 포함된 공고를 숨깁니다.</span>
                                </label>
                                <div className="relative">
                                    <Ban className="absolute left-3 top-2.5 w-5 h-5 text-slate-400" />
                                    <input 
                                        type="text" 
                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-red-100 transition-all text-sm font-medium placeholder-slate-400"
                                        placeholder="예: 청소, 폐기물, 공사 (띄어쓰기로 구분)"
                                        value={excludeInput}
                                        onChange={(e) => setExcludeInput(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
                                    />
                                </div>
                          </div>

                          {/* Checkbox Options */}
                          <div className="flex flex-col gap-2 pt-2">
                              <div className="flex flex-wrap gap-4">
                                  <label className="flex items-center gap-2 cursor-pointer group">
                                      <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${useMajorKeywords ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300 group-hover:border-blue-400'}`}>
                                          {useMajorKeywords && <Check className="w-3.5 h-3.5" />}
                                      </div>
                                      <input type="checkbox" className="hidden" checked={useMajorKeywords} onChange={(e) => setUseMajorKeywords(e.target.checked)} />
                                      <span className="text-sm font-bold text-slate-600 group-hover:text-blue-600">주요 키워드 포함</span>
                                  </label>

                                  <label className="flex items-center gap-2 cursor-pointer group">
                                      <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${useMajorAgencies ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300 group-hover:border-blue-400'}`}>
                                          {useMajorAgencies && <Check className="w-3.5 h-3.5" />}
                                      </div>
                                      <input type="checkbox" className="hidden" checked={useMajorAgencies} onChange={(e) => setUseMajorAgencies(e.target.checked)} />
                                      <span className="text-sm font-bold text-slate-600 group-hover:text-blue-600">주요 기관 포함</span>
                                  </label>

                                  <label className="flex items-center gap-2 cursor-pointer group">
                                      <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${useExcludedKeywords ? 'bg-red-500 border-red-500 text-white' : 'bg-white border-slate-300 group-hover:border-red-400'}`}>
                                          {useExcludedKeywords && <Check className="w-3.5 h-3.5" />}
                                      </div>
                                      <input type="checkbox" className="hidden" checked={useExcludedKeywords} onChange={(e) => setUseExcludedKeywords(e.target.checked)} />
                                      <span className="text-sm font-bold text-slate-600 group-hover:text-red-600">등록된 제외어 적용</span>
                                  </label>
                              </div>

                              {/* Active Major Keywords Display */}
                              {useMajorKeywords && majorKeywords.length > 0 && (
                                  <div className="mt-2 text-xs text-blue-600 bg-blue-50 p-2.5 rounded-lg border border-blue-100 break-keep leading-relaxed flex items-start gap-2">
                                      <Tag className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 opacity-70" />
                                      <div>
                                          <span className="font-bold mr-1">적용 중인 주요 키워드:</span>
                                          <div className="flex flex-wrap gap-1 mt-1.5">
                                              {majorKeywords.map((k, i) => (
                                                  <span key={i} className="inline-block px-1.5 py-0.5 bg-white border border-blue-200 rounded text-blue-700 font-medium">
                                                      {k}
                                                  </span>
                                              ))}
                                          </div>
                                      </div>
                                  </div>
                              )}

                              {/* Active Major Agencies Display */}
                              {useMajorAgencies && majorAgencies.length > 0 && (
                                  <div className="mt-2 text-xs text-indigo-600 bg-indigo-50 p-2.5 rounded-lg border border-indigo-100 break-keep leading-relaxed flex items-start gap-2">
                                      <Building2 className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 opacity-70" />
                                      <div>
                                          <span className="font-bold mr-1">적용 중인 주요 기관:</span>
                                          <div className="flex flex-wrap gap-1 mt-1.5">
                                              {majorAgencies.map((k, i) => (
                                                  <span key={i} className="inline-block px-1.5 py-0.5 bg-white border border-indigo-200 rounded text-indigo-700 font-medium">
                                                      {k}
                                                  </span>
                                              ))}
                                          </div>
                                      </div>
                                  </div>
                              )}
                          </div>
                      </div>

                      {/* Right: Date & Actions */}
                      <div className="lg:col-span-4 flex flex-col gap-4 border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6">
                           <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500">검색 기간</label>
                                <div className="flex items-center gap-2">
                                    <div className="relative flex-1">
                                        <input 
                                            type="date" 
                                            className="w-full p-2 pl-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
                                            value={parseApiDateToInput(beginDateParam?.value || '')}
                                            onChange={(e) => handleDateChange('start', e.target.value)}
                                        />
                                    </div>
                                    <span className="text-slate-400">~</span>
                                    <div className="relative flex-1">
                                        <input 
                                            type="date" 
                                            className="w-full p-2 pl-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
                                            value={parseApiDateToInput(endDateParam?.value || '')}
                                            onChange={(e) => handleDateChange('end', e.target.value)}
                                        />
                                    </div>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex flex-wrap gap-1">
                                        <button onClick={() => setDatePreset(0)} className="flex-1 py-1.5 text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100 rounded hover:bg-blue-100 transition-colors">
                                            당일
                                        </button>
                                        <button onClick={() => setDatePreset(3)} className="flex-1 py-1.5 text-[10px] font-bold bg-slate-100 text-slate-500 rounded hover:bg-slate-200 transition-colors">
                                            3일
                                        </button>
                                        <button onClick={() => setDatePreset(7)} className="flex-1 py-1.5 text-[10px] font-bold bg-slate-100 text-slate-500 rounded hover:bg-slate-200 transition-colors">
                                            1주
                                        </button>
                                        <button onClick={() => setDatePreset(30)} className="flex-1 py-1.5 text-[10px] font-bold bg-slate-100 text-slate-500 rounded hover:bg-slate-200 transition-colors">
                                            1개월
                                        </button>
                                    </div>
                                </div>
                           </div>

                           <div className="flex-1 flex flex-col justify-end gap-2 mt-2">
                               <button 
                                  onClick={() => handleFetch()}
                                  disabled={loading}
                                  className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 disabled:opacity-70 shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2 transform active:scale-95"
                               >
                                   {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                                   검색 실행
                               </button>
                               <div className="flex gap-2">
                                   <button 
                                        onClick={applyDefaultSettings}
                                        className="flex-1 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-50 transition-colors"
                                   >
                                       기본값 불러오기
                                   </button>
                               </div>
                           </div>
                      </div>
                  </div>
              </div>

              {/* Error Display */}
              {globalError && (
                  <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 border border-red-100 animate-slide-up">
                      <AlertCircle className="w-5 h-5 flex-shrink-0" />
                      <span className="font-bold">{globalError}</span>
                  </div>
              )}

              {/* Results Area */}
              {results ? (
                  renderResultList()
              ) : (
                  // Empty State Guide
                  <div className="flex flex-col items-center justify-center py-20 text-center opacity-50">
                      <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-6">
                          <Search className="w-10 h-10 text-slate-300" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-700 mb-2">검색 조건을 입력하고 조회하세요</h3>
                      <p className="text-slate-500 max-w-md">
                          공고명 키워드, 기간, 기관명을 조합하여 나라장터 입찰 정보를 조회할 수 있습니다.
                      </p>
                  </div>
              )}
          </div>
      );
  };

  const renderContent = () => {
    switch (view) {
      case 'explorer': return renderApiExplorer();
      case 'settings': return (
        <div className="max-w-4xl mx-auto space-y-6">
          
          {/* 1. API Keys Config (Unified) */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
             <h2 className="text-xl font-bold mb-4 text-slate-800 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-slate-700"/> API 키 설정
             </h2>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 {/* Nara Key */}
                 <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                            공공데이터포털 (나라장터) Key
                        </label>
                        {config.apiKey ? (
                            <span className="flex items-center gap-1 text-[10px] font-bold bg-green-100 text-green-700 px-2 py-1 rounded-full">
                                <ShieldCheck className="w-3 h-3" /> Active
                            </span>
                        ) : (
                             <span className="flex items-center gap-1 text-[10px] font-bold bg-red-100 text-red-700 px-2 py-1 rounded-full">
                                <ShieldAlert className="w-3 h-3" /> Missing
                            </span>
                        )}
                      </div>
                      <input
                          type="password"
                          className="w-full border p-2 rounded-xl text-sm font-mono bg-slate-50"
                          value={config.apiKey}
                          onChange={(e) => setAppConfig({ ...config, apiKey: e.target.value })}
                          placeholder="공공데이터포털 Decoding 키 입력"
                      />
                      <p className="text-xs text-slate-500 mt-1">* 나라장터 입찰공고 조회를 위해 필수입니다.</p>
                 </div>

                 {/* Gemini Key */}
                 <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                             Google Gemini API Key
                        </label>
                        {config.geminiApiKey ? (
                            <span className="flex items-center gap-1 text-[10px] font-bold bg-green-100 text-green-700 px-2 py-1 rounded-full">
                                <ShieldCheck className="w-3 h-3" /> Active
                            </span>
                        ) : (
                             <span className="flex items-center gap-1 text-[10px] font-bold bg-red-100 text-red-700 px-2 py-1 rounded-full">
                                <ShieldAlert className="w-3 h-3" /> Missing
                            </span>
                        )}
                      </div>
                      <input
                          type="password"
                          className="w-full border p-2 rounded-xl text-sm font-mono bg-slate-50"
                          value={config.geminiApiKey}
                          onChange={(e) => setAppConfig({ ...config, geminiApiKey: e.target.value })}
                          placeholder="AI Studio에서 발급받은 키 입력 (AIza...)"
                      />
                      <p className="text-xs text-slate-500 mt-1">* AI 분석 기능을 위해 필수입니다.</p>
                 </div>
             </div>
             
             <div className="mt-6 pt-4 border-t border-slate-100">
                  <button onClick={() => { saveConfig(config); showToast('API 키 설정이 저장되었습니다.', 'success'); }} className="w-full sm:w-auto px-6 py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 flex items-center justify-center gap-2 text-sm shadow-md transition-all ml-auto">
                      <Save className="w-4 h-4" /> 키 저장하기
                  </button>
             </div>
          </div>

          {/* 2. Export Settings (Combined Manual & Auto) */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex justify-between items-start mb-6">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-green-600"/> 데이터 내보내기 및 자동 리포트
                </h2>
              </div>
              
              <div className="space-y-6">
                  {/* Target Sheet URL */}
                  <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">
                          1. 내보내기 대상 구글 시트 URL (수동/바로가기용)
                      </label>
                      <input
                          type="text"
                          className="w-full border p-2 rounded-xl text-sm bg-slate-50"
                          value={config.targetSheetUrl || ''}
                          onChange={(e) => setAppConfig({ ...config, targetSheetUrl: e.target.value })}
                          placeholder="https://docs.google.com/spreadsheets/d/..."
                      />
                      <p className="text-xs text-slate-500 mt-1">* '데이터 복사 후 열기' 버튼 클릭 시 새 탭으로 열리는 시트 주소입니다.</p>
                  </div>

                  <div className="w-full h-px bg-slate-100"></div>

                  {/* GAS Webhook */}
                  <div>
                      <div className="flex justify-between items-center mb-2">
                          <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                              2. 구글 시트 연동 및 자동 이메일 발송
                              <span className="text-[10px] font-normal bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                                  <Mail className="w-3 h-3" /> 매일 아침 8시 리포트
                              </span>
                          </label>
                          <button 
                                onClick={() => setShowGasGuide(!showGasGuide)} 
                                className="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg hover:bg-blue-100"
                            >
                                {showGasGuide ? '설정 가이드 접기' : '설정 가이드 보기'}
                          </button>
                      </div>

                      {showGasGuide && (
                          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4 text-sm space-y-3 animate-fade-in">
                              <div className="font-bold text-slate-800">1. 구글 시트에서 스크립트 편집기 열기</div>
                              <p className="text-slate-600">구글 시트 상단 메뉴: <code className="bg-white border p-1 rounded">확장 프로그램</code> &gt; <code className="bg-white border p-1 rounded">Apps Script</code></p>
                              
                              <div className="font-bold text-slate-800 mt-2">2. 아래 코드 복사 후 붙여넣기 (API Key 수정 필수!)</div>
                              <div className="relative">
                                  <pre className="bg-slate-800 text-slate-200 p-3 rounded-lg text-xs font-mono overflow-auto max-h-40">{GAS_SCRIPT_CODE}</pre>
                                  <button 
                                    onClick={() => { navigator.clipboard.writeText(GAS_SCRIPT_CODE); showToast('코드가 복사되었습니다.', 'success'); }}
                                    className="absolute top-2 right-2 bg-white/20 text-white p-1.5 rounded hover:bg-white/30"
                                    title="코드 복사"
                                  >
                                    <Copy className="w-4 h-4" />
                                  </button>
                              </div>
                              <p className="text-xs text-red-500 mt-1 font-bold">* 중요: 코드 상단의 NARA_API_KEY와 RECIPIENT_EMAIL 변수를 본인 정보로 꼭 수정하세요.</p>

                              <div className="font-bold text-slate-800 mt-2">3. 배포하기 (웹 앱용)</div>
                              <ul className="list-disc pl-5 text-slate-600 text-xs space-y-1">
                                  <li>우측 상단 <code className="bg-white border p-1 rounded">배포</code> &gt; <code className="bg-white border p-1 rounded">새 배포</code></li>
                                  <li>다음 사용자(Execute as): <strong>나(Me)</strong></li>
                                  <li>엑세스 권한(Who has access): <strong>모든 사용자(Anyone)</strong> <span className="text-red-500 font-bold">*필수</span></li>
                                  <li>생성된 URL을 아래 칸에 입력하세요.</li>
                              </ul>

                              <div className="font-bold text-slate-800 mt-2 flex items-center gap-2">
                                  4. 트리거 설정 (자동 이메일용) <Clock className="w-4 h-4 text-blue-600" />
                              </div>
                              <ul className="list-disc pl-5 text-slate-600 text-xs space-y-1">
                                  <li>좌측 메뉴의 <strong>시계 아이콘(트리거)</strong> 클릭 &gt; 우측 하단 <strong>트리거 추가</strong></li>
                                  <li>실행할 함수: <strong>sendDailyReport</strong></li>
                                  <li>이벤트 소스: <strong>시간 기반</strong> &gt; 유형: <strong>일 단위</strong></li>
                                  <li>시간: <strong>오전 8시 ~ 9시</strong> 선택 후 저장</li>
                              </ul>
                          </div>
                      )}

                      <input
                          type="text"
                          className="w-full border p-2 rounded-xl text-sm bg-slate-50"
                          value={config.googleSheetWebhookUrl || ''}
                          onChange={(e) => setAppConfig({ ...config, googleSheetWebhookUrl: e.target.value })}
                          placeholder="https://script.google.com/macros/s/.../exec"
                      />
                      <p className="text-xs text-slate-500 mt-1">* '시트 자동 전송' 버튼 사용 시 데이터를 수신할 Web App URL입니다.</p>
                  </div>

                  <div className="pt-2 text-right">
                      <button onClick={() => { saveConfig(config); showToast('내보내기 설정이 저장되었습니다.', 'success'); }} className="px-4 py-2 bg-green-600 text-white rounded-lg font-bold hover:bg-green-700 flex items-center gap-2 text-sm ml-auto">
                          <Save className="w-4 h-4" /> 설정 저장
                      </button>
                  </div>
              </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Major Agencies Manager */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-fit">
                 <h2 className="text-xl font-bold mb-4 text-slate-800 flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-blue-600"/> 주요 발주기관 관리
                 </h2>
                 <p className="text-xs text-slate-500 mb-4">검색 시 '주요 기관 포함' 체크박스를 통해 자동 검색될 기관 목록입니다.</p>
                 
                 <div className="flex gap-2 mb-4">
                     <input 
                       type="text" 
                       className="flex-1 border p-2 rounded-lg text-sm"
                       placeholder="기관명 입력"
                       value={newAgency}
                       onChange={(e) => setNewAgency(e.target.value)}
                       onKeyDown={(e) => e.key === 'Enter' && handleAddMajorAgency()}
                     />
                     <button onClick={handleAddMajorAgency} className="bg-blue-100 text-blue-700 p-2 rounded-lg hover:bg-blue-200">
                         <Plus className="w-5 h-5" />
                     </button>
                 </div>

                 <div className="space-y-2 max-h-[200px] overflow-y-auto pr-2">
                     {majorAgencies.map((agency, idx) => (
                         <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded-lg text-sm">
                             <span>{agency}</span>
                             <button onClick={() => handleDeleteMajorAgency(idx)} className="text-slate-400 hover:text-red-500">
                                 <X className="w-4 h-4" />
                             </button>
                         </div>
                     ))}
                     {majorAgencies.length === 0 && <div className="text-center text-slate-400 py-4 text-sm">등록된 기관이 없습니다.</div>}
                 </div>
              </div>

              {/* Major Keywords Manager */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-fit">
                 <h2 className="text-xl font-bold mb-4 text-slate-800 flex items-center gap-2">
                    <Search className="w-5 h-5 text-blue-600"/> 주요 키워드 관리
                 </h2>
                 <p className="text-xs text-slate-500 mb-4">검색 시 '주요 키워드 포함' 체크박스를 통해 자동 검색될 키워드 목록입니다.</p>
                 
                 <div className="flex gap-2 mb-4">
                     <input 
                       type="text" 
                       className="flex-1 border p-2 rounded-lg text-sm"
                       placeholder="키워드 입력"
                       value={newKeyword}
                       onChange={(e) => setNewKeyword(e.target.value)}
                       onKeyDown={(e) => e.key === 'Enter' && handleAddMajorKeyword()}
                     />
                     <button onClick={handleAddMajorKeyword} className="bg-blue-100 text-blue-700 p-2 rounded-lg hover:bg-blue-200">
                         <Plus className="w-5 h-5" />
                     </button>
                 </div>

                 <div className="space-y-2 max-h-[200px] overflow-y-auto pr-2">
                     {majorKeywords.map((kw, idx) => (
                         <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded-lg text-sm">
                             <span>{kw}</span>
                             <button onClick={() => handleDeleteMajorKeyword(idx)} className="text-slate-400 hover:text-red-500">
                                 <X className="w-4 h-4" />
                             </button>
                         </div>
                     ))}
                     {majorKeywords.length === 0 && <div className="text-center text-slate-400 py-4 text-sm">등록된 키워드가 없습니다.</div>}
                 </div>
              </div>

              {/* Excluded Keywords Manager */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-fit">
                 <h2 className="text-xl font-bold mb-4 text-slate-800 flex items-center gap-2">
                    <Ban className="w-5 h-5 text-red-500"/> 제외 키워드 관리
                 </h2>
                 <p className="text-xs text-slate-500 mb-4">검색 시 '등록된 제외어 적용' 체크박스를 통해 결과에서 제외될 키워드 목록입니다.</p>
                 
                 <div className="flex gap-2 mb-4">
                     <input 
                       type="text" 
                       className="flex-1 border p-2 rounded-lg text-sm"
                       placeholder="제외어 입력 (예: 청소)"
                       value={newExcludeKeyword}
                       onChange={(e) => setNewExcludeKeyword(e.target.value)}
                       onKeyDown={(e) => e.key === 'Enter' && handleAddExcludedKeyword()}
                     />
                     <button onClick={handleAddExcludedKeyword} className="bg-red-100 text-red-700 p-2 rounded-lg hover:bg-red-200">
                         <Plus className="w-5 h-5" />
                     </button>
                 </div>

                 <div className="space-y-2 max-h-[200px] overflow-y-auto pr-2">
                     {excludedKeywords.map((kw, idx) => (
                         <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded-lg text-sm">
                             <span>{kw}</span>
                             <button onClick={() => handleDeleteExcludedKeyword(idx)} className="text-slate-400 hover:text-red-500">
                                 <X className="w-4 h-4" />
                             </button>
                         </div>
                     ))}
                     {excludedKeywords.length === 0 && <div className="text-center text-slate-400 py-4 text-sm">등록된 제외어가 없습니다.</div>}
                 </div>
              </div>
          </div>

          {/* Company Info for AI */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
             <h2 className="text-xl font-bold mb-4 text-slate-800 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600"/> 매칭 기업 정보 (AI 분석용)
             </h2>
             <p className="text-xs text-slate-500 mb-4">AI가 입찰 공고의 적합성을 분석할 때 사용하는 우리 회사의 정보입니다. 팀 구성, 주요 사업 영역 등을 상세히 적어주세요.</p>
             
             <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 mb-1 flex items-center gap-1">
                   <Globe className="w-4 h-4" /> 기업 홈페이지 URL
                </label>
                <input
                    type="text"
                    className="w-full border p-2 rounded-lg text-sm bg-slate-50"
                    placeholder="https://example.com"
                    value={companyUrl}
                    onChange={(e) => setCompanyUrl(e.target.value)}
                />
             </div>

             <label className="block text-sm font-bold text-slate-700 mb-1">
                 사업 영역 및 팀 구성 상세
             </label>
             <textarea 
                className="w-full h-64 border p-4 rounded-xl text-sm font-mono bg-slate-50 leading-relaxed"
                value={companyInfo}
                onChange={(e) => setCompanyInfo(e.target.value)}
             />
             <div className="mt-4 text-right">
                <button onClick={handleSaveCompanyInfo} className="px-6 py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 flex items-center gap-2 ml-auto">
                    <Save className="w-4 h-4" /> 정보 저장
                </button>
             </div>
          </div>

        </div>
      );
      case 'main':
      default: return renderMainSearch();
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Toast Container */}
      <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-50 flex flex-col gap-2 w-full max-w-md pointer-events-none">
          {toasts.map(toast => (
              <div 
                key={toast.id} 
                className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl backdrop-blur-md border animate-slide-up pointer-events-auto
                    ${toast.type === 'success' ? 'bg-green-50/90 border-green-200 text-green-800' : 
                      toast.type === 'error' ? 'bg-red-50/90 border-red-200 text-red-800' : 
                      'bg-slate-800/90 border-slate-700 text-white'}`}
              >
                  {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 flex-shrink-0" />}
                  {toast.type === 'error' && <AlertCircle className="w-5 h-5 flex-shrink-0" />}
                  {toast.type === 'info' && <Info className="w-5 h-5 flex-shrink-0" />}
                  <span className="text-sm font-bold">{toast.message}</span>
              </div>
          ))}
      </div>

      {/* Export Modal */}
      <ExportGuideModal 
        isOpen={isExportModalOpen} 
        onClose={() => setIsExportModalOpen(false)}
        onConfirm={handleConfirmExport}
      />

      {/* Sidebar */}
      <aside className="w-20 lg:w-64 bg-slate-900 text-slate-300 flex-shrink-0 flex flex-col transition-all duration-300">
        <div className="p-6 flex items-center gap-3 font-bold text-white text-xl">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/50">N</div>
          <span className="hidden lg:block">NaraBot_Newbiz</span>
        </div>
        
        <nav className="flex-1 px-4 space-y-2 mt-6">
          <button onClick={() => setView('main')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${view === 'main' ? 'bg-blue-600 text-white shadow-lg' : 'hover:bg-slate-800'}`}>
            <Search className="w-5 h-5" />
            <span className="hidden lg:block font-medium">통합 검색</span>
          </button>
          
          <button onClick={() => setView('explorer')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${view === 'explorer' ? 'bg-blue-600 text-white shadow-lg' : 'hover:bg-slate-800'}`}>
            <Terminal className="w-5 h-5" />
            <span className="hidden lg:block font-medium">API 상세 조회</span>
          </button>
          
          <button onClick={() => setView('settings')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${view === 'settings' ? 'bg-blue-600 text-white shadow-lg' : 'hover:bg-slate-800'}`}>
            <Settings className="w-5 h-5" />
            <span className="hidden lg:block font-medium">설정</span>
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="h-16 flex items-center justify-between px-8 border-b border-slate-200 bg-white/80 backdrop-blur-sm z-10">
           <h1 className="font-bold text-xl text-slate-800">
             {view === 'main' && '통합 검색 및 분석'}
             {view === 'explorer' && 'API 상세 조회'}
             {view === 'settings' && '설정'}
           </h1>
           {config.apiKey === DEFAULT_CONFIG.apiKey && (
             <span className="text-xs font-medium bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full">Demo Mode</span>
           )}
        </header>

        <div className="flex-1 overflow-auto p-8">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;