import { ApiEndpoint, AppConfig } from './types';

export const DEFAULT_CONFIG: AppConfig = {
  // User provided key for Nara Market (Public Data Portal)
  apiKey: 'b0888a45a740279ff233b3211632e443ba8b58a99f6f7376cc439541dc270b92',
  // User provided key for Google Gemini (AI)
  geminiApiKey: 'AIzaSyCY51p_GwXGdi0qC0OFaTaDpb2DB9_jiO4', 
  baseUrl: 'https://apis.data.go.kr/1230000/ad/BidPublicInfoService',
  corsProxy: false,
  targetSheetUrl: 'https://docs.google.com/spreadsheets/d/1Fx6hNWbPtW_A9ZO59y-TJJvXWBsy9WE7nphPT7kpdrU/edit?gid=0#gid=0',
  googleSheetWebhookUrl: '', // Default empty
};

export const TEAM_COLORS: Record<string, string> = {
  '온라인클래스': 'bg-pink-100 text-pink-700 border-pink-200',
  '부트캠프': 'bg-orange-100 text-orange-700 border-orange-200',
  'B2B비즈팀': 'bg-blue-100 text-blue-700 border-blue-200',
  '프러덕트팀': 'bg-purple-100 text-purple-700 border-purple-200',
  '개발팀': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  'KHP팀': 'bg-cyan-100 text-cyan-700 border-cyan-200',
  '커뮤니티팀': 'bg-indigo-100 text-indigo-700 border-indigo-200',
  'ETC': 'bg-gray-100 text-gray-600 border-gray-200'
};

export const DEFAULT_MAJOR_AGENCIES = [
  "과학기술정보통신부",
  "정보통신기획평가원",
  "고용노동부",
  "산업통상자원부",
  "중소벤처기업부",
  "한국지능정보사회진흥원",
  "한국산업기술진흥원"
];

export const DEFAULT_MAJOR_KEYWORDS = [
  "인공지능",
  "AI",
  "DX",
  "AX",
  "디지털전환",
  "RISE",
  "부트캠프"
];

export const DEFAULT_EXCLUDED_KEYWORDS = [
  "폐기물",
  "청소",
  "공사",
  "철거",
  "단순노무",
  "구매"
];

// Keywords to prioritize in "Relevance" sorting
export const EDUCATION_KEYWORDS = [
  "교육", "훈련", "연수", "강의", "강좌", "이러닝", "e-learning", 
  "콘텐츠", "커리큘럼", "캠프", "부트캠프", "양성", "인재", "역량", 
  "학교", "대학", "학습", "멘토", "과정", "아카데미", "스쿨", "교원", "학생"
];

export const DEFAULT_COMPANY_INFO = `[모두의연구소 사업 영역 및 담당 팀 상세]

① 온라인클래스 팀 (Online Class)
- 사업 영역: 이러닝 콘텐츠 개발, 온라인 교육 과정 설계·운영, 교육용 디지털 콘텐츠 제작
- 핵심 키워드: 온라인 교육, 이러닝, 콘텐츠 개발, 비대면 교육, 학습 콘텐츠
- 입찰 적합 공고: 온라인 교육 콘텐츠 개발, 디지털 학습 콘텐츠 제작, 비대면 교육 플랫폼 활용

② 부트캠프 팀 (Bootcamp / K-Digital Training)
- 사업 영역: K-Digital Training 운영, 국비지원 장기 교육 과정, 청년 취업 연계형 AI·SW 부트캠프
- 핵심 키워드: 부트캠프, 장기 교육, 국비교육, 청년 취업, 실무형 교육
- 입찰 적합 공고: AI·SW 인재양성, 청년 디지털 인재 육성, 취업 연계 교육 프로그램

③ B2B 비즈팀 (기업교육·컨설팅)
- 사업 영역: 기업 대상 직무 교육, AI·데이터·DX 전환 교육, 기업 맞춤형 교육·컨설팅
- 핵심 키워드: 재직자 교육, 직무교육, 디지털 전환(DX), 기업 교육
- 입찰 적합 공고: 재직자 직무역량 강화, 기업 DX 교육·훈련, 산업 맞춤형 인력 양성

④ 프러덕트팀 (Product / Platform)
- 사업 영역: LMS 플랫폼 기획·운영, 웹 서비스 기획, 커뮤니티 플랫폼 설계·운영
- 핵심 키워드: LMS, 플랫폼 기획, 커뮤니티 시스템, 포털 운영
- 입찰 적합 공고: 교육·연구 플랫폼 구축, 커뮤니티·포털 기획/운영, 플랫폼 고도화·운영

⑤ 개발팀 (Development)
- 사업 영역: SI/SM (시스템 구축·유지보수), 웹·플랫폼 시스템 개발, AI 모델 개발 및 기술 구현
- 핵심 키워드: 시스템 구축, 유지보수, AI 모델 개발, 서비스 개발
- 입찰 적합 공고: 정보시스템 구축(SI), 시스템 운영·유지보수(SM), AI 기술 개발

⑥ KHP 팀 (K-하이테크 플랫폼)
- 사업 영역: 재직자 대상 AI·데이터·DX 실무 교육, 기업 맞춤형 훈련 플랫폼 운영, 고용노동부 기반 인력양성
- 핵심 키워드: 재직자 훈련, K-하이테크, 실무 중심 AI·DX 교육
- 입찰 적합 공고: 재직자 직무전환 훈련, 산업 맞춤형 고급 인력 양성, AI·DX 기반 직무훈련

⑦ 커뮤니티 팀 (LAB / Research Community)
- 사업 영역: LAB 기반 연구 커뮤니티 운영, 프로젝트 중심 연구 활동, 카카오임팩트재단 협업
- 정량 실적: 누적 연구모임 1,022개, 연구자 11,196명, 논문 100편+
- 핵심 키워드: 연구 커뮤니티, LAB, 논문, 오픈소스, 협업 연구
- 입찰 적합 공고: 연구 생태계 구축, 산학협력·연구 커뮤니티 운영, 오픈이노베이션·R&D 인력양성

⑧ ETC
- 기타 단순 사무, 청소, 건설, 물품 구매 등 비관련 영역`;

export const DEFAULT_COMPANY_URL = "https://modulabs.co.kr/";

export const ENDPOINTS: ApiEndpoint[] = [
  {
    id: 'getBidPblancListInfoServcPPSSrch',
    name: '조건별 용역 입찰공고 조회',
    path: '/getBidPblancListInfoServcPPSSrch',
    description: '나라장터 검색조건에 의한 입찰공고 용역조회 (키워드 검색 가능)',
    defaultParams: [
      { key: 'numOfRows', value: '10', description: '한 페이지 결과 수', required: true },
      { key: 'pageNo', value: '1', description: '페이지 번호', required: true },
      { key: 'inqryBgnDt', value: new Date().toISOString().slice(0, 10).replace(/-/g, '') + '0000', description: '검색시작일시 (YYYYMMDDHHMM)', required: true },
      { key: 'inqryEndDt', value: new Date().toISOString().slice(0, 10).replace(/-/g, '') + '2359', description: '검색종료일시 (YYYYMMDDHHMM)', required: true },
      { key: 'bidNtceNm', value: '', description: '입찰공고명(제목)', required: false },
      { key: 'type', value: 'json', description: '응답형식', required: true },
    ],
  },
  {
    id: 'getBidPblancListInfoServc',
    name: '용역 입찰공고 조회 (전체)',
    path: '/getBidPblancListInfoServc',
    description: '입찰공고목록 정보에 대한 용역조회 (단순 목록)',
    defaultParams: [
      { key: 'numOfRows', value: '10', description: '한 페이지 결과 수', required: true },
      { key: 'pageNo', value: '1', description: '페이지 번호', required: true },
      { key: 'inqryDiv', value: '1', description: '검색구분 (1:검색, 2:공고번호)', required: true },
      { key: 'inqryBgnDt', value: new Date().toISOString().slice(0, 10).replace(/-/g, '') + '0000', description: '검색시작일시 (YYYYMMDDHHMM)', required: false },
      { key: 'inqryEndDt', value: new Date().toISOString().slice(0, 10).replace(/-/g, '') + '2359', description: '검색종료일시 (YYYYMMDDHHMM)', required: false },
      { key: 'bidNtceNm', value: '', description: '입찰공고명(제목) - 자동 경로 전환', required: false },
      { key: 'type', value: 'json', description: '응답형식 (json/xml)', required: true },
    ],
  },
  {
    id: 'getBidPblancListInfoChgHstryServc',
    name: '용역 변경이력 조회',
    path: '/getBidPblancListInfoChgHstryServc',
    description: '입찰공고목록 정보에 대한 용역변경이력조회',
    defaultParams: [
      { key: 'numOfRows', value: '10', description: '한 페이지 결과 수', required: true },
      { key: 'pageNo', value: '1', description: '페이지 번호', required: true },
      { key: 'bidNtceNo', value: '', description: '입찰공고번호', required: true },
      { key: 'type', value: 'json', description: '응답형식', required: true },
    ],
  },
  {
    id: 'getBidPblancListInfoServcBsisAmount',
    name: '용역 기초금액 조회',
    path: '/getBidPblancListInfoServcBsisAmount',
    description: '입찰공고목록 정보에 대한 용역기초금액조회',
    defaultParams: [
      { key: 'numOfRows', value: '10', description: '한 페이지 결과 수', required: true },
      { key: 'pageNo', value: '1', description: '페이지 번호', required: true },
      { key: 'bidNtceNo', value: '', description: '입찰공고번호', required: true },
      { key: 'type', value: 'json', description: '응답형식', required: true },
    ],
  },
];