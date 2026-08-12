const http = require('http');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');
const serviceDb = require('./service-db');

const PORT = process.env.PORT || 3000;
const SERVICE_VERSION = '8.23.0';
const CHARACTER_SLOTS = 5;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SHARDS = [
  { id:'LUNA-1', name:'루나', region:'KR', label:'추천', maxPlayers:48 },
  { id:'ASTRA-1', name:'아스트라', region:'KR', label:'혼잡', maxPlayers:48 },
  { id:'NOVA-1', name:'노바', region:'KR', label:'신규', maxPlayers:48 }
];
const PUBLIC_DIR = path.join(__dirname, 'public');
const SAVE_FILE = path.join(__dirname, 'saves.json');
const GUILDS_FILE = path.join(__dirname, 'guilds.json');
const MARKET_FILE = path.join(__dirname, 'market.json');
const TICK_RATE = 30;
const STATE_RATE = 20;
const MAX_ROOM_PLAYERS = 48;
const MAX_PARTY = 4;
const MAX_INVENTORY = 30;
const MAX_WAREHOUSE = 60;
const MAX_GUILD_WAREHOUSE = 40;
const MAX_GUILD_MEMBERS = 30;
const MAX_MAIL = 50;
const MAX_AUCTION_LISTINGS = 120;
const MAX_AUCTIONS_PER_PLAYER = 10;
const AUCTION_TAX = 0.05;
const MAIL_POSTAGE = 25;
const MATCH_PREFERRED_SIZE = 4;
const MATCH_MIN_SIZE = 2;
const MATCH_FALLBACK_MS = 10000;
const PLAYER_RADIUS = 18;

const FIELD = { width: 8200, height: 5600, theme: 'field' };
const TOWN = { id:'aether', name:'에테르 대마을', x:720, y:650, radius:470 };
const TOWNS = [
  TOWN,
  { id:'frosthaven', name:'프로스트헤이븐', x:4920, y:650, radius:360 },
  { id:'sandharbor', name:'샌드하버', x:1350, y:3260, radius:340 }
];
const WORLD_REGIONS = [
  {id:'plains',name:'에테르 초원',x:120,y:150,w:1800,h:1650,level:'Lv.1~4',color:'#2d5a3d'},
  {id:'forest',name:'고대 수림',x:1750,y:350,w:1800,h:1900,level:'Lv.4~8',color:'#1f4933'},
  {id:'snow',name:'백은 설원',x:3500,y:120,w:2550,h:1750,level:'Lv.8~13',color:'#819aaa'},
  {id:'desert',name:'황금 사막',x:250,y:2100,w:2250,h:1950,level:'Lv.10~15',color:'#a27b45'},
  {id:'ruins',name:'망각의 폐허',x:2450,y:2200,w:1800,h:1850,level:'Lv.13~18',color:'#5a5364'},
  {id:'volcano',name:'홍염 화산',x:4250,y:1950,w:1800,h:2100,level:'Lv.16~22',color:'#71382e'}
];
// v8-23: 기존 핵심 지역은 그대로 두고 월드 바깥으로 탐험 변경을 확장한다.
const WORLD_FRONTIERS = [
  {id:'snow',name:'백은 설원 · 북방 변경',x:6050,y:120,w:2050,h:1830,level:'Lv.11~15',color:'#718d9c',frontier:true},
  {id:'desert',name:'황금 사막 · 남부 대상로',x:250,y:4050,w:2200,h:1350,level:'Lv.13~17',color:'#98703e',frontier:true},
  {id:'ruins',name:'망각의 폐허 · 침몰 구역',x:2450,y:4050,w:1800,h:1350,level:'Lv.16~20',color:'#514b5e',frontier:true},
  {id:'volcano',name:'홍염 화산 · 잿빛 심부',x:4250,y:4050,w:3850,h:1350,level:'Lv.19~25',color:'#643029',frontier:true},
  {id:'volcano',name:'홍염 화산 · 동부 용암대',x:6050,y:1950,w:2050,h:2100,level:'Lv.18~24',color:'#68342a',frontier:true}
];
const WORLD_RENDER_REGIONS = [...WORLD_REGIONS,...WORLD_FRONTIERS];
const WORLD_PORTALS = [
  {id:'aether-frost',name:'설원 관문',x:1030,y:620,destX:4630,destY:650,dest:'프로스트헤이븐'},
  {id:'frost-aether',name:'에테르 귀환문',x:4620,y:650,destX:1030,destY:620,dest:'에테르 대마을'},
  {id:'aether-sand',name:'사막 관문',x:720,y:1030,destX:1350,destY:2960,dest:'샌드하버'},
  {id:'sand-aether',name:'에테르 귀환문',x:1350,y:2960,destX:720,destY:1030,dest:'에테르 대마을'},
  {id:'ruin-volcano',name:'홍염 균열',x:4050,y:3140,destX:4520,destY:2920,dest:'홍염 화산'},
  {id:'volcano-ruin',name:'폐허 균열',x:4520,y:2920,destX:4050,destY:3140,dest:'망각의 폐허'}
];
const WORLD_CHESTS = [
  {id:'chest01',x:1560,y:1510,region:'plains',level:3},{id:'chest02',x:2180,y:610,region:'forest',level:5},
  {id:'chest03',x:3220,y:1920,region:'forest',level:8},{id:'chest04',x:3940,y:420,region:'snow',level:9},
  {id:'chest05',x:5740,y:1520,region:'snow',level:13},{id:'chest06',x:620,y:3860,region:'desert',level:12},
  {id:'chest07',x:2170,y:2530,region:'desert',level:15},{id:'chest08',x:2840,y:3840,region:'ruins',level:15},
  {id:'chest09',x:4070,y:2360,region:'ruins',level:18},{id:'chest10',x:4720,y:3820,region:'volcano',level:18},
  {id:'chest11',x:5900,y:2480,region:'volcano',level:21},{id:'chest12',x:5350,y:3520,region:'volcano',level:22},
  {id:'chest13',x:6780,y:520,region:'snow',level:13},{id:'chest14',x:7750,y:1510,region:'snow',level:15},
  {id:'chest15',x:720,y:4920,region:'desert',level:16},{id:'chest16',x:2140,y:5230,region:'desert',level:17},
  {id:'chest17',x:3380,y:4930,region:'ruins',level:19},{id:'chest18',x:4080,y:5260,region:'ruins',level:20},
  {id:'chest19',x:6150,y:4740,region:'volcano',level:22},{id:'chest20',x:7580,y:5070,region:'volcano',level:24}
];
const DAY_CYCLE_MS = 8 * 60 * 1000;
// v8-8: 월드 탐험 구조 / 실제 충돌 / 건물 내부 / 지역 던전 입구
const WORLD_RIVERS = [
  {id:'plainsRiver',name:'새벽강',x:1425,y:180,w:125,h:1650,color:'#3d8194',bridges:[{y1:610,y2:760},{y1:1370,y2:1515}]},
  {id:'forestStream',name:'수림 계류',x:2760,y:390,w:105,h:1770,color:'#356f78',bridges:[{y1:1030,y2:1165}]}
];
const FIELD_PATHS = [
  {id:'plainsPilgrim',region:'plains',name:'새벽 순례길',width:30,points:[[720,1010],[930,1100],[1160,1260],[1375,1435],[1490,1445],[1710,1450]]},
  {id:'plainsScout',region:'plains',name:'정찰대 오솔길',width:22,points:[[1010,830],[1260,930],[1360,1080],[1390,1320]]},
  {id:'forestWatch',region:'forest',name:'수림 감시로',width:24,points:[[1780,1080],[2010,1150],[2260,1260],[2490,1270],[2735,1110],[2810,1100],[3070,960],[3330,820]]},
  {id:'forestRoot',region:'forest',name:'고목 뿌리길',width:18,points:[[2260,1260],[2350,1460],[2460,1650],[2460,1830],[2640,1990]]},
  {id:'snowNorthwind',region:'snow',name:'북풍 순찰로',width:24,points:[[4620,650],[4800,790],[5070,930],[5320,990],[5550,1000],[5660,620]]},
  {id:'snowMirror',region:'snow',name:'거울호수 빙도',width:18,points:[[4920,650],[5000,890],[5050,1120],[5050,1290],[5350,1370]]},
  {id:'desertCaravan',region:'desert',name:'황금 대상로',width:30,points:[[1350,2960],[1510,3090],[1710,3220],[1900,3350],[2050,3420]]},
  {id:'desertOasis',region:'desert',name:'오아시스 샛길',width:20,points:[[1350,3260],[1120,3420],[860,3500],[620,3600]]},
  {id:'ruinsCauseway',region:'ruins',name:'망각의 석로',width:25,points:[[3240,3070],[3440,3180],[3650,3350],[3920,3500]]},
  {id:'ruinsTowerRoad',region:'ruins',name:'관측탑 회랑',width:18,points:[[3240,3070],[3440,3000],[3650,2970],[3850,3000]]},
  {id:'volcanoObsidian',region:'volcano',name:'흑요석 순례로',width:26,points:[[4520,2920],[4780,2820],[5160,2860],[5420,3120],[5550,3680]]},
  {id:'volcanoMineRoad',region:'volcano',name:'홍염 광산로',width:18,points:[[5160,2860],[5030,2600],[5010,2320],[5010,2140]]},
  {id:'snowFrontierRoad',region:'snow',name:'북방 변경 순례로',width:22,points:[[5660,620],[6100,620],[6550,690],[7020,820],[7520,1100],[7810,1500]]},
  {id:'snowIceRidgeRoad',region:'snow',name:'빙벽 능선길',width:16,points:[[6550,690],[6720,1180],[7060,1540],[7560,1680]]},
  {id:'desertSouthRoad',region:'desert',name:'남부 대상로',width:28,points:[[960,3860],[850,4250],[980,4660],[1420,5000],[2140,5230]]},
  {id:'ruinsSunkenRoad',region:'ruins',name:'침몰 기록로',width:20,points:[[3920,3500],[3890,4100],[3720,4500],[3380,4930],[4050,5260]]},
  {id:'volcanoAshRoad',region:'volcano',name:'잿빛 심부길',width:24,points:[[5550,3680],[5800,4140],[6150,4520],[6830,4840],[7580,5070]]},
  {id:'volcanoEastRoad',region:'volcano',name:'동부 용암 순환로',width:18,points:[[5900,2480],[6380,2500],[6840,2690],[7310,3040],[7800,3380]]}
];
const FIELD_TERRACES = [
  {id:'plainsRise',region:'plains',name:'바람언덕',x:1080,y:1510,w:790,h:260,level:1,color:'#557343'},
  {id:'forestHighland',region:'forest',name:'고목 능선',x:1840,y:1570,w:900,h:420,level:2,color:'#355742'},
  {id:'forestShelf',region:'forest',name:'수림 절벽턱',x:2920,y:1240,w:470,h:340,level:2,color:'#304c3b'},
  {id:'snowShelf',region:'snow',name:'백은 빙원',x:4860,y:900,w:820,h:430,level:2,color:'#9eb5bf'},
  {id:'desertDune',region:'desert',name:'황금 모래등성이',x:1550,y:3150,w:770,h:520,level:1,color:'#a98755'},
  {id:'ruinsPlatform',region:'ruins',name:'거신의 회랑',x:3400,y:3260,w:720,h:520,level:2,color:'#5e5869'},
  {id:'volcanoShelf',region:'volcano',name:'홍염 분화대',x:5200,y:3300,w:680,h:560,level:3,color:'#744238'},
  {id:'snowFrontierShelf',region:'snow',name:'북방 빙벽대',x:6500,y:1040,w:1300,h:620,level:3,color:'#8ca7b4'},
  {id:'desertSouthShelf',region:'desert',name:'황금 협곡대',x:520,y:4440,w:1500,h:760,level:2,color:'#9d7a49'},
  {id:'ruinsSunkenShelf',region:'ruins',name:'침몰 기록층',x:2850,y:4350,w:1300,h:820,level:3,color:'#565162'},
  {id:'volcanoDeepShelf',region:'volcano',name:'검댕 심부대',x:5850,y:4420,w:1900,h:820,level:4,color:'#62382f'}
];
const FIELD_ARENAS = [
  {id:'meadowArena',region:'plains',name:'바람의 원형터',x:1710,y:1450,r:215,bossType:'meadowGuardian',style:'grass'},
  {id:'forestHuntArena',region:'forest',name:'고목의 사냥터',x:3130,y:1740,r:235,bossType:null,style:'forest'},
  {id:'frostHornArena',region:'snow',name:'북풍의 설원장',x:5550,y:1000,r:250,bossType:'frostMammoth',style:'snow'},
  {id:'sandWyrmArena',region:'desert',name:'모래왕의 함몰지',x:2050,y:3420,r:255,bossType:'sandWyrm',style:'desert'},
  {id:'ruinColossusArena',region:'ruins',name:'거신의 봉인광장',x:3980,y:3540,r:245,bossType:'ruinColossus',style:'ruins'},
  {id:'volcanoWyrmArena',region:'volcano',name:'벨카노스 분화구',x:5550,y:3680,r:260,bossType:'volcanoWyrm',style:'volcano'},
  {id:'snowFrontierArena',region:'snow',name:'백야 사냥터',x:7420,y:1420,r:285,bossType:null,style:'snow'},
  {id:'desertFrontierArena',region:'desert',name:'황금 협곡 사냥터',x:1880,y:4900,r:280,bossType:null,style:'desert'},
  {id:'ruinsFrontierArena',region:'ruins',name:'침몰 수호광장',x:3500,y:4770,r:270,bossType:null,style:'ruins'},
  {id:'volcanoFrontierArena',region:'volcano',name:'잿불 투기장',x:7000,y:4850,r:300,bossType:null,style:'volcano'}
];
const FIELD_HAZARDS = [
  {id:'iceMirror',region:'snow',name:'거울호수 빙판',kind:'ice',shape:'circle',x:5050,y:1290,r:175},
  {id:'iceNorth',region:'snow',name:'북풍 빙판',kind:'ice',shape:'rect',x:5240,y:760,w:430,h:150},
  {id:'sandstormWest',region:'desert',name:'황금 모래폭풍',kind:'sandstorm',shape:'rect',x:520,y:2700,w:520,h:560},
  {id:'sandstormEast',region:'desert',name:'붉은 모래폭풍',kind:'sandstorm',shape:'circle',x:1980,y:2580,r:230},
  {id:'ruinCollapseA',region:'ruins',name:'붕괴하는 석판',kind:'collapse',shape:'circle',x:3040,y:3540,r:155,period:7000,activeMs:1900,offset:600},
  {id:'ruinCollapseB',region:'ruins',name:'균열 회랑',kind:'collapse',shape:'rect',x:3820,y:2580,w:290,h:220,period:7600,activeMs:1800,offset:3100},
  {id:'lavaVentA',region:'volcano',name:'용암 분출구',kind:'lava',shape:'circle',x:4820,y:2480,r:145,period:6200,activeMs:1650,offset:500},
  {id:'lavaVentB',region:'volcano',name:'홍염 균열',kind:'lava',shape:'rect',x:5300,y:2960,w:330,h:180,period:6800,activeMs:1750,offset:2500},
  {id:'lavaVentC',region:'volcano',name:'심장부 용암지대',kind:'lava',shape:'circle',x:5760,y:3460,r:165,period:5900,activeMs:1500,offset:4100},
  {id:'iceFrontierA',region:'snow',name:'북방 유빙지',kind:'ice',shape:'rect',x:6360,y:920,w:520,h:210},
  {id:'iceFrontierB',region:'snow',name:'백야 빙판',kind:'ice',shape:'circle',x:7440,y:1530,r:230},
  {id:'sandstormSouth',region:'desert',name:'남부 황사 회랑',kind:'sandstorm',shape:'rect',x:820,y:4430,w:620,h:540},
  {id:'ruinCollapseC',region:'ruins',name:'침몰 석판층',kind:'collapse',shape:'circle',x:3400,y:4690,r:190,period:7200,activeMs:2000,offset:1800},
  {id:'lavaVentD',region:'volcano',name:'잿빛 심부 분출구',kind:'lava',shape:'circle',x:6250,y:4660,r:180,period:6300,activeMs:1750,offset:1100},
  {id:'lavaVentE',region:'volcano',name:'동부 용암맥',kind:'lava',shape:'rect',x:7140,y:2940,w:420,h:210,period:6900,activeMs:1900,offset:3300},
  {id:'lavaVentF',region:'volcano',name:'검댕 분화열',kind:'lava',shape:'circle',x:7600,y:5060,r:185,period:6100,activeMs:1650,offset:4800}
];
const FIELD_GATES = [
  {id:'ruinsSeal',region:'ruins',name:'망각의 봉인문',gate:{x:3560,y:3390,w:80,h:120},switches:[{id:'westRune',name:'서쪽 봉인석',x:3440,y:3325},{id:'eastRune',name:'동쪽 봉인석',x:3740,y:3570}],openMs:120000}
];
const FIELD_REMASTER_OBSTACLES = [
  {id:'plainsRidgeA',shape:'rect',kind:'cliff',x:1080,y:1570,w:255,h:72},
  {id:'plainsRidgeB',shape:'rect',kind:'cliff',x:1585,y:1625,w:285,h:72},
  {id:'plainsStoneA',shape:'circle',kind:'rock',x:1210,y:1660,r:42},
  {id:'plainsStoneB',shape:'circle',kind:'rock',x:1835,y:1185,r:46},
  {id:'forestThicketA',shape:'rect',kind:'thicket',x:1845,y:1630,w:235,h:78},
  {id:'forestThicketB',shape:'rect',kind:'thicket',x:3060,y:1260,w:255,h:78},
  {id:'forestTreeWall1',shape:'circle',kind:'tree',x:1900,y:1460,r:52},
  {id:'forestTreeWall2',shape:'circle',kind:'tree',x:2035,y:1515,r:50},
  {id:'forestTreeWall3',shape:'circle',kind:'tree',x:2170,y:1580,r:54},
  {id:'forestTreeWall4',shape:'circle',kind:'tree',x:2510,y:910,r:48},
  {id:'forestTreeWall5',shape:'circle',kind:'tree',x:2635,y:850,r:52},
  {id:'forestTreeWall6',shape:'circle',kind:'tree',x:2980,y:1370,r:50},
  {id:'forestTreeWall7',shape:'circle',kind:'tree',x:3230,y:1500,r:52},
  {id:'forestLogA',shape:'rect',kind:'fallenLog',x:2860,y:1845,w:175,h:44},
  {id:'snowRidgeA',shape:'rect',kind:'cliff',x:4720,y:1180,w:260,h:72},{id:'snowRidgeB',shape:'rect',kind:'cliff',x:5300,y:1450,w:360,h:76},
  {id:'desertRidgeA',shape:'rect',kind:'cliff',x:1520,y:3640,w:350,h:72},{id:'desertRockGate',shape:'circle',kind:'rock',x:2260,y:3260,r:58},
  {id:'ruinsPillarWallA',shape:'rect',kind:'ruinWall',x:3340,y:3710,w:330,h:65},{id:'ruinsPillarA',shape:'circle',kind:'rock',x:4090,y:3330,r:54},
  {id:'volcanoRidgeA',shape:'rect',kind:'lavaCliff',x:5100,y:3370,w:280,h:72},{id:'volcanoBasaltGate',shape:'circle',kind:'rock',x:5850,y:3710,r:58}
];
const WORLD_BUILDINGS = [
  // v8-14: 건물마다 용도와 외형이 읽히도록 건축 유형을 분리하고 실제 내부 공간을 확장.
  {id:'aetherInn',name:'새벽 여관',townId:'aether',x:350,y:430,w:205,h:150,entrance:{x:455,y:605},interior:'aetherInn',style:'inn',architecture:'inn'},
  {id:'aetherSmithy',name:'브람 대장간',townId:'aether',x:425,y:805,w:195,h:135,entrance:{x:525,y:780},interior:'aetherSmithy',style:'smithy',architecture:'smithy'},
  {id:'aetherGuild',name:'모험가 길드회관',townId:'aether',x:850,y:375,w:235,h:160,entrance:{x:968,y:560},interior:'aetherGuild',style:'guildhall',architecture:'guildhall'},
  {id:'aetherMarket',name:'리오의 잡화점',townId:'aether',x:300,y:640,w:155,h:105,entrance:{x:475,y:692},interior:'aetherMarket',style:'market',architecture:'market'},
  {id:'aetherBank',name:'에테르 창고',townId:'aether',x:765,y:825,w:155,h:105,entrance:{x:842,y:805},interior:'aetherBank',style:'bank',architecture:'bank'},
  {id:'aetherStable',name:'루카의 마구간',townId:'aether',x:940,y:825,w:200,h:110,entrance:{x:1040,y:805},interior:'aetherStable',style:'stable',architecture:'stable'},
  {id:'aetherSalon',name:'루미 의상실',townId:'aether',x:280,y:890,w:155,h:105,entrance:{x:360,y:870},interior:'aetherSalon',style:'salon',architecture:'salon'},
  {id:'frostInn',name:'설빛 여관',townId:'frosthaven',x:4650,y:405,w:190,h:145,entrance:{x:4745,y:575},interior:'frostInn',style:'inn',architecture:'frostInn'},
  {id:'frostSmithy',name:'백은 대장간',townId:'frosthaven',x:5035,y:720,w:195,h:140,entrance:{x:5135,y:700},interior:'frostSmithy',style:'smithy',architecture:'frostSmithy'},
  {id:'sandInn',name:'모래바람 여관',townId:'sandharbor',x:1095,y:3035,w:195,h:145,entrance:{x:1195,y:3205},interior:'sandInn',style:'inn',architecture:'desertInn'},
  {id:'sandGuild',name:'사막 원정소',townId:'sandharbor',x:1460,y:3360,w:210,h:140,entrance:{x:1565,y:3335},interior:'sandGuild',style:'guildhall',architecture:'desertGuild'}
];
const INTERIOR_DEFS = {
  aetherInn:{name:'새벽 여관',style:'inn',layout:'inn',width:960,height:640,return:{x:455,y:625},action:{x:720,y:245,label:'포근한 침대 · X',kind:'rest'}},
  aetherSmithy:{name:'브람 대장간',style:'smithy',layout:'smithy',width:960,height:640,return:{x:525,y:760},services:['blacksmith'],serviceNpcs:{blacksmith:{x:645,y:270,name:'대장장이 브람',sprite:'blacksmith',role:'강화 · 제작'}},action:{x:760,y:245,label:'거대한 용광로 · X',kind:'forge'}},
  aetherGuild:{name:'모험가 길드회관',style:'guildhall',layout:'guildhall',width:960,height:640,return:{x:968,y:580},action:{x:685,y:250,label:'원정 게시판 · X',kind:'board'}},
  aetherMarket:{name:'리오의 잡화점',style:'inn',layout:'market',width:960,height:640,return:{x:490,y:692},services:['merchant'],serviceNpcs:{merchant:{x:650,y:255,name:'상인 리오',sprite:'merchant',role:'잡화 · 장비 상점'}}},
  aetherBank:{name:'에테르 창고',style:'guildhall',layout:'bank',width:960,height:640,return:{x:842,y:785},services:['banker'],serviceNpcs:{banker:{x:650,y:255,name:'창고지기 미나',sprite:'banker',role:'개인 창고'}}},
  aetherStable:{name:'루카의 마구간',style:'guildhall',layout:'stable',width:960,height:640,return:{x:1040,y:785},services:['stablemaster'],serviceNpcs:{stablemaster:{x:650,y:255,name:'마구간지기 루카',sprite:'stablemaster',role:'펫 · 탈것'}}},
  aetherSalon:{name:'루미 의상실',style:'arcane',layout:'salon',width:960,height:640,return:{x:360,y:850},services:['stylist'],serviceNpcs:{stylist:{x:650,y:255,name:'스타일리스트 루미',sprite:'stylist',role:'외형 · 코스튬'}}},
  frostInn:{name:'설빛 여관',style:'inn',layout:'frostInn',width:960,height:640,return:{x:4745,y:595},action:{x:720,y:245,label:'따뜻한 난로 · X',kind:'rest'}},
  frostSmithy:{name:'백은 대장간',style:'smithy',layout:'frostSmithy',width:960,height:640,return:{x:5135,y:680},services:['blacksmith'],serviceNpcs:{blacksmith:{x:645,y:270,name:'빙철 장인 에다',sprite:'blacksmith',role:'강화 · 제작'}},action:{x:760,y:245,label:'빙철 작업대 · X',kind:'forge'}},
  sandInn:{name:'모래바람 여관',style:'inn',layout:'desertInn',width:960,height:640,return:{x:1195,y:3225},action:{x:720,y:245,label:'휴식용 침상 · X',kind:'rest'}},
  sandGuild:{name:'사막 원정소',style:'guildhall',layout:'desertGuild',width:960,height:640,return:{x:1565,y:3315},action:{x:685,y:250,label:'탐사 지도 · X',kind:'board'}}
};
const INTERIOR_BASE_OBSTACLES = [
  {id:'northWall',shape:'rect',x:0,y:0,w:960,h:54},{id:'westWall',shape:'rect',x:0,y:0,w:54,h:640},{id:'eastWall',shape:'rect',x:906,y:0,w:54,h:640}
];
const INTERIOR_LAYOUT_OBSTACLES = {
  inn:[{id:'innCounter',shape:'rect',x:125,y:145,w:310,h:70},{id:'innTableA',shape:'rect',x:335,y:350,w:170,h:85},{id:'innShelf',shape:'rect',x:710,y:112,w:135,h:50}],
  smithy:[{id:'smithCounter',shape:'rect',x:120,y:150,w:300,h:70},{id:'anvilBench',shape:'rect',x:350,y:365,w:155,h:76},{id:'forgeRack',shape:'rect',x:720,y:110,w:130,h:62}],
  guildhall:[{id:'guildDesk',shape:'rect',x:120,y:145,w:320,h:68},{id:'mapTable',shape:'rect',x:335,y:345,w:200,h:98},{id:'guildShelf',shape:'rect',x:700,y:105,w:150,h:58}],
  market:[{id:'shopCounter',shape:'rect',x:115,y:145,w:360,h:72},{id:'displayA',shape:'rect',x:280,y:350,w:120,h:70},{id:'displayB',shape:'rect',x:520,y:350,w:120,h:70},{id:'shopShelf',shape:'rect',x:720,y:105,w:130,h:60}],
  bank:[{id:'bankCounter',shape:'rect',x:115,y:145,w:380,h:72},{id:'vaultA',shape:'rect',x:710,y:100,w:145,h:80},{id:'vaultB',shape:'rect',x:710,y:250,w:145,h:80},{id:'bench',shape:'rect',x:330,y:390,w:210,h:55}],
  stable:[{id:'stallA',shape:'rect',x:110,y:120,w:175,h:185},{id:'stallB',shape:'rect',x:675,y:120,w:175,h:185},{id:'feedBench',shape:'rect',x:350,y:390,w:250,h:55}],
  salon:[{id:'salonCounter',shape:'rect',x:120,y:145,w:320,h:68},{id:'mirrorA',shape:'rect',x:720,y:100,w:115,h:55},{id:'wardrobe',shape:'rect',x:700,y:300,w:150,h:80},{id:'fittingBench',shape:'rect',x:330,y:390,w:200,h:55}],
  frostInn:[{id:'frostCounter',shape:'rect',x:125,y:145,w:310,h:70},{id:'hearthBench',shape:'rect',x:330,y:355,w:190,h:75},{id:'frostShelf',shape:'rect',x:705,y:110,w:140,h:55}],
  frostSmithy:[{id:'iceCounter',shape:'rect',x:120,y:150,w:300,h:70},{id:'iceAnvil',shape:'rect',x:350,y:365,w:155,h:76},{id:'iceRack',shape:'rect',x:720,y:110,w:130,h:62}],
  desertInn:[{id:'desertCounter',shape:'rect',x:125,y:145,w:310,h:70},{id:'cushionTable',shape:'rect',x:330,y:355,w:190,h:75},{id:'desertShelf',shape:'rect',x:705,y:110,w:140,h:55}],
  desertGuild:[{id:'desertDesk',shape:'rect',x:120,y:145,w:320,h:68},{id:'mapTable',shape:'rect',x:335,y:345,w:200,h:98},{id:'desertShelf',shape:'rect',x:700,y:105,w:150,h:58}]
};
function interiorObstaclesForZone(zone){const def=interiorDefForZone(zone);return [...INTERIOR_BASE_OBSTACLES,...(INTERIOR_LAYOUT_OBSTACLES[def?.layout]||INTERIOR_LAYOUT_OBSTACLES.guildhall||[])];}

const WORLD_OBSTACLES = [
  ...FIELD_REMASTER_OBSTACLES,
  {id:'plainsCliff1',shape:'rect',kind:'cliff',x:1110,y:1710,w:430,h:95},{id:'forestCliff1',shape:'rect',kind:'cliff',x:2080,y:2020,w:560,h:110},
  {id:'snowCliff1',shape:'rect',kind:'cliff',x:4100,y:1710,w:640,h:105},{id:'desertCliff1',shape:'rect',kind:'cliff',x:520,y:2500,w:620,h:105},
  {id:'ruinsWall1',shape:'rect',kind:'ruinWall',x:2830,y:2690,w:520,h:80},{id:'ruinsWall2A',shape:'rect',kind:'ruinWall',x:3560,y:3260,w:80,h:130},{id:'ruinsWall2B',shape:'rect',kind:'ruinWall',x:3560,y:3510,w:80,h:180},
  {id:'volcanoCliff1',shape:'rect',kind:'lavaCliff',x:4680,y:2240,w:620,h:100},{id:'volcanoRock1',shape:'circle',kind:'rock',x:5450,y:2730,r:86},
  {id:'forestTree1',shape:'circle',kind:'tree',x:1940,y:1210,r:54},{id:'forestTree2',shape:'circle',kind:'tree',x:2290,y:880,r:58},
  {id:'snowRock1',shape:'circle',kind:'rock',x:4050,y:1040,r:62},{id:'snowRock2',shape:'circle',kind:'rock',x:5520,y:1180,r:58},
  {id:'snowPineBarrier',shape:'rect',kind:'cliff',x:4540,y:1410,w:360,h:74},
  {id:'desertRock1',shape:'circle',kind:'rock',x:1870,y:2780,r:65},{id:'desertMesa1',shape:'rect',kind:'cliff',x:820,y:3650,w:420,h:82},
  {id:'desertMesa2',shape:'circle',kind:'rock',x:2050,y:3620,r:82},
  {id:'ruinsColumn1',shape:'circle',kind:'rock',x:2970,y:2940,r:48},{id:'ruinsColumn2',shape:'circle',kind:'rock',x:3930,y:2770,r:52},
  {id:'volcanoBasalt1',shape:'circle',kind:'rock',x:4920,y:3480,r:74},{id:'volcanoBasalt2',shape:'circle',kind:'rock',x:5650,y:3300,r:70},
  {id:'snowFrontierCliff1',shape:'rect',kind:'cliff',x:6320,y:1660,w:720,h:92},{id:'snowFrontierRock1',shape:'circle',kind:'rock',x:7180,y:720,r:74},{id:'snowFrontierRock2',shape:'circle',kind:'rock',x:7840,y:1240,r:68},
  {id:'desertSouthCliff1',shape:'rect',kind:'cliff',x:420,y:5200,w:640,h:88},{id:'desertSouthRock1',shape:'circle',kind:'rock',x:1650,y:4490,r:78},{id:'desertSouthRock2',shape:'circle',kind:'rock',x:2260,y:5050,r:70},
  {id:'ruinsSunkenWall1',shape:'rect',kind:'ruinWall',x:2730,y:4490,w:540,h:72},{id:'ruinsSunkenPillar1',shape:'circle',kind:'rock',x:3990,y:4510,r:62},{id:'ruinsSunkenPillar2',shape:'circle',kind:'rock',x:3030,y:5190,r:58},
  {id:'volcanoDeepCliff1',shape:'rect',kind:'lavaCliff',x:5660,y:5160,w:760,h:92},{id:'volcanoDeepBasalt1',shape:'circle',kind:'rock',x:6700,y:4480,r:84},{id:'volcanoDeepBasalt2',shape:'circle',kind:'rock',x:7420,y:4600,r:82},{id:'volcanoEastBasalt',shape:'rect',kind:'lavaCliff',x:6500,y:3500,w:680,h:90}
];
const DUNGEON_ENTRANCES = [
  {id:'forestGate',type:'forest',name:'고대 숲의 폐허',x:2110,y:730,minLevel:3,region:'forest'},
  {id:'abyssGate',type:'abyss',name:'심연의 묘지',x:3290,y:2490,minLevel:6,region:'ruins'},
  {id:'emberGate',type:'ember',name:'홍염 광산',x:5010,y:2140,minLevel:10,region:'volcano'}
];
const WORLD_SECRETS = [
  {id:'ruinCrevice',name:'무너진 벽의 틈',x:3610,y:3510,destX:3815,destY:3650,returnX:3650,returnY:3510,region:'ruins',minLevel:10,rewardGold:420},
  {id:'forestRootTunnel',name:'고목 아래 숨은 길',x:2460,y:1830,destX:2640,destY:1990,returnX:2490,returnY:1845,region:'forest',minLevel:5,rewardGold:260},
  {id:'snowFrontierCrevice',name:'빙벽 아래 숨은 틈',x:7080,y:1660,destX:7330,destY:1790,returnX:7140,returnY:1650,region:'snow',minLevel:12,rewardGold:520},
  {id:'volcanoAshTunnel',name:'잿빛 용암굴',x:6400,y:5140,destX:6710,destY:5310,returnX:6470,returnY:5120,region:'volcano',minLevel:19,rewardGold:860}
];

// v8-11: 지역 퀘스트 허브 / 소형 탐험 던전 / 보물 도감 / 발견률
const REGION_HUBS = [
  {id:'plainsHub',region:'plains',name:'새벽 초소',x:1260,y:930,minLevel:1,npc:{id:'lia',name:'정찰대장 리아',sprite:'quest'}},
  {id:'forestHub',region:'forest',name:'수림 감시소',x:2260,y:1260,minLevel:4,npc:{id:'elena',name:'숲지기 엘레나',sprite:'dungeon'}},
  {id:'snowHub',region:'snow',name:'백은 전초기지',x:4510,y:1040,minLevel:8,npc:{id:'sven',name:'설원 사냥꾼 스벤',sprite:'stablemaster'}},
  {id:'desertHub',region:'desert',name:'황금길 야영지',x:1740,y:3440,minLevel:10,npc:{id:'nara',name:'탐사대장 나라',sprite:'raid'}},
  {id:'ruinsHub',region:'ruins',name:'기록자 야영지',x:3240,y:3070,minLevel:13,npc:{id:'iona',name:'기록관 이오나',sprite:'post'}},
  {id:'volcanoHub',region:'volcano',name:'홍염 감시대',x:5160,y:2860,minLevel:16,npc:{id:'harken',name:'화산 감시관 하르켄',sprite:'blacksmith'}}
];
const REGION_STORY_DEFS = {
  plains:[
    {id:'plainsTalk',title:'초원의 이상 징후',event:'talk',goal:1,text:'새벽 초소의 정찰대장 리아와 이야기하라.',rewardGold:120,rewardXp:90},
    {id:'plainsHunt',title:'흩어진 에테르 점액',event:'kill',target:'slime',goal:5,text:'에테르 초원에서 슬라임 5마리를 처치하라.',rewardGold:220,rewardXp:180},
    {id:'plainsTrace',title:'오래된 수호석',event:'discover',target:'plainsShrine',goal:1,text:'초원 북동쪽의 오래된 수호석을 찾아라.',rewardGold:350,rewardXp:260}
  ],
  forest:[
    {id:'forestTalk',title:'속삭이는 나무들',event:'talk',goal:1,text:'수림 감시소의 숲지기 엘레나와 이야기하라.',rewardGold:180,rewardXp:140},
    {id:'forestHunt',title:'수림의 포식자',event:'kill',target:'wolf',goal:6,text:'고대 수림의 늑대 6마리를 처치하라.',rewardGold:340,rewardXp:300},
    {id:'forestCave',title:'뿌리 아래의 메아리',event:'mini',target:'echoCave',goal:1,text:'메아리 동굴의 퍼즐을 풀고 심층 유물을 회수하라.',rewardGold:600,rewardXp:520}
  ],
  snow:[
    {id:'snowTalk',title:'하얀 발자국',event:'talk',goal:1,text:'백은 전초기지의 스벤과 이야기하라.',rewardGold:260,rewardXp:220},
    {id:'snowHunt',title:'빙결 늑대 무리',event:'kill',target:'iceWolf',goal:7,text:'백은 설원의 빙결 늑대 7마리를 처치하라.',rewardGold:520,rewardXp:460},
    {id:'snowWatch',title:'북풍의 감시탑',event:'discover',target:'snowWatch',goal:1,text:'설원 북동쪽의 북풍 감시탑을 발견하라.',rewardGold:760,rewardXp:650}
  ],
  desert:[
    {id:'desertTalk',title:'모래 아래의 소리',event:'talk',goal:1,text:'황금길 야영지의 탐사대장 나라와 이야기하라.',rewardGold:320,rewardXp:280},
    {id:'desertHunt',title:'약탈단의 흔적',event:'kill',target:'desertRaider',goal:6,text:'황금 사막의 약탈자 6명을 처치하라.',rewardGold:620,rewardXp:560},
    {id:'desertMine',title:'버려진 금빛 폐광',event:'mini',target:'dustMine',goal:1,text:'금빛 폐광의 레버를 작동시켜 봉인된 보물을 회수하라.',rewardGold:900,rewardXp:780}
  ],
  ruins:[
    {id:'ruinsTalk',title:'사라진 기록',event:'talk',goal:1,text:'기록자 야영지의 이오나와 이야기하라.',rewardGold:420,rewardXp:380},
    {id:'ruinsHunt',title:'깨어난 수호병',event:'kill',target:'ruinSentinel',goal:7,text:'망각의 폐허 수호병 7기를 쓰러뜨려라.',rewardGold:780,rewardXp:720},
    {id:'ruinsTower',title:'잊힌 관측탑',event:'mini',target:'forgottenTower',goal:1,text:'잊힌 관측탑의 스위치와 레버를 풀고 정상의 유물을 회수하라.',rewardGold:1200,rewardXp:980}
  ],
  volcano:[
    {id:'volcanoTalk',title:'붉은 진동',event:'talk',goal:1,text:'홍염 감시대의 하르켄과 이야기하라.',rewardGold:520,rewardXp:460},
    {id:'volcanoHunt',title:'용암의 포식자',event:'kill',target:'lavaBeast',goal:8,text:'홍염 화산의 용암 야수 8마리를 처치하라.',rewardGold:980,rewardXp:900},
    {id:'volcanoCrater',title:'심장부의 불꽃',event:'discover',target:'volcanoCrater',goal:1,text:'화산 남동쪽의 붉은 심장 분화구를 발견하라.',rewardGold:1500,rewardXp:1250}
  ]
};
// v8-12: 살아있는 지역 NPC / 지역 사건 / 퀘스트 진행에 따른 월드 변화
const REGION_LIVING_NPCS = {
  plains:[
    {id:'plains_guard',name:'초소 경비병 토린',sprite:'blacksmith',role:'경비',homeX:1175,homeY:990,speed:34,path:[[1175,990],[1350,1010],[1385,900],[1210,860]],lines:['남쪽 길은 내가 지키고 있어.','수호석 쪽에서 이상한 진동이 들렸어.']},
    {id:'plains_scout',name:'정찰병 미오',sprite:'quest',role:'정찰',homeX:1325,homeY:850,speed:42,path:[[1325,850],[1460,815],[1510,930],[1360,980]],lines:['초원 바람이 오늘은 거칠어.','리아 대장에게 새 흔적을 보고해야겠어.']}
  ],
  forest:[
    {id:'forest_keeper',name:'수림지기 루엔',sprite:'dungeon',role:'수림 관리',homeX:2165,homeY:1320,speed:30,path:[[2165,1320],[2320,1370],[2370,1190],[2220,1140]],lines:['나무들이 조금씩 안정을 되찾고 있어.','뿌리의 소리를 듣는 법을 익혀야 해.']},
    {id:'forest_healer',name:'약초사 세린',sprite:'stylist',role:'치유',homeX:2370,homeY:1300,speed:27,path:[[2370,1300],[2440,1410],[2260,1460],[2170,1340]],lines:['상처가 있으면 약초를 조금 나눠줄게.','오염된 잎은 맨손으로 만지면 안 돼.']}
  ],
  snow:[
    {id:'snow_guard',name:'설원 경비대 이반',sprite:'stablemaster',role:'경비',homeX:4425,homeY:1095,speed:31,path:[[4425,1095],[4610,1110],[4680,980],[4490,925]],lines:['눈보라가 오기 전에 순찰을 끝내야 해.','북풍 감시탑의 불빛을 확인했어.']},
    {id:'snow_medic',name:'구호병 에다',sprite:'post',role:'구호',homeX:4600,homeY:960,speed:26,path:[[4600,960],[4680,1050],[4535,1150],[4380,1030]],lines:['동상 환자가 줄어서 다행이야.','따뜻한 차 한 잔은 모험가에게도 필요해.']}
  ],
  desert:[
    {id:'desert_guard',name:'사막 호위대 라잔',sprite:'raid',role:'호위',homeX:1650,homeY:3500,speed:36,path:[[1650,3500],[1810,3540],[1900,3400],[1710,3335]],lines:['모래폭풍 뒤에는 약탈단이 움직여.','물통은 꼭 가득 채워 둬.']},
    {id:'desert_trader',name:'행상인 파라',sprite:'merchant',role:'교역',homeX:1840,homeY:3370,speed:25,path:[[1840,3370],[1910,3490],[1750,3570],[1610,3440]],lines:['폐광에서 나온 광석은 값이 꽤 나가.','오아시스 길이 다시 열리면 장사가 나아질 텐데.']}
  ],
  ruins:[
    {id:'ruins_scholar',name:'기록조사원 벨',sprite:'post',role:'조사',homeX:3150,homeY:3130,speed:24,path:[[3150,3130],[3320,3170],[3400,3010],[3200,2940]],lines:['이 문자, 분명 같은 시대의 기록이야.','관측탑 자료가 복원되면 큰 단서가 될 거야.']},
    {id:'ruins_guard',name:'유적 호위병 케른',sprite:'blacksmith',role:'호위',homeX:3345,homeY:2990,speed:29,path:[[3345,2990],[3430,3115],[3270,3210],[3090,3050]],lines:['수호병이 다시 움직이면 바로 알려 줘.','무너진 벽 너머는 아직 위험해.']}
  ],
  volcano:[
    {id:'volcano_guard',name:'홍염 방위병 라크',sprite:'blacksmith',role:'방위',homeX:5070,homeY:2930,speed:32,path:[[5070,2930],[5245,2950],[5300,2790],[5115,2740]],lines:['용암 흐름이 어제보다 빨라졌어.','방열 장벽이 버티는 동안 길을 확보해야 해.']},
    {id:'volcano_engineer',name:'장벽 기술자 베나',sprite:'auction',role:'정비',homeX:5250,homeY:2760,speed:25,path:[[5250,2760],[5350,2870],[5200,3010],[5035,2860]],lines:['방열석 하나만 더 있으면 장벽을 강화할 수 있어.','균열 온도가 조금 내려갔어. 좋은 징조야.']}
  ]
};
const REGION_BANTER = {
  plains:[['서쪽 순찰은 어땠어?','슬라임 흔적뿐이야. 그래도 방심은 금물이야.'],['보급 마차가 늦네.','리아 대장이 길을 다시 확인 중이래.']],
  forest:[['나무의 속삭임이 잦아들었어.','모험가가 동굴의 공명석을 찾은 덕분일지도 몰라.'],['약초 바구니 좀 옮겨 줄래?','순찰 끝나면 바로 도울게.']],
  snow:[['감시탑 불빛 봤어?','응. 오늘 밤은 길을 잃을 걱정이 덜하겠네.'],['바람이 더 세질 것 같아.','구호 천막 끈을 한 번 더 묶어 두자.']],
  desert:[['폐광 쪽에 또 발자국이 있어.','약탈단이면 해 지기 전에 대비해야 해.'],['오아시스 길이 열렸대.','그럼 내일은 상단이 들어오겠네.']],
  ruins:[['이 기록 조각, 별자리와 관련 있어.','관측탑 렌즈와 맞춰 보면 될지도 몰라.'],['동쪽 벽이 또 흔들렸어.','접근 금지 표식을 세워 둘게.']],
  volcano:[['장벽 온도가 올라가고 있어.','냉각석을 더 넣어. 지금 무너지면 끝이야.'],['분화구 쪽 불빛이 약해졌어.','잠깐이라도 숨 돌릴 수 있겠군.']]
};
const REGION_INCIDENT_DEFS = {
  plains:{name:'새벽 초소 긴급 방어',monster:'goblin',goal:5,rewardGold:320,rewardXp:260},
  forest:{name:'수림 오염체 폭주',monster:'sprout',goal:6,rewardGold:420,rewardXp:360},
  snow:{name:'빙결 늑대의 습격',monster:'iceWolf',goal:6,rewardGold:520,rewardXp:460},
  desert:{name:'황금길 약탈단 기습',monster:'desertRaider',goal:6,rewardGold:650,rewardXp:570},
  ruins:{name:'폐허 수호병 재기동',monster:'ruinSentinel',goal:7,rewardGold:820,rewardXp:720},
  volcano:{name:'용암 야수 방벽 돌파',monster:'lavaBeast',goal:7,rewardGold:1050,rewardXp:900}
};
const REGION_COMPLETION_CINEMATICS = {
  plains:{title:'새벽 초소에 다시 켜진 불',scenes:[{speaker:'정찰대장 리아',text:'초원의 흐름이 안정됐어. 처음 왔을 때보다 초소의 표정도 달라졌지.'},{speaker:'초소 경비병 토린',text:'이제 밤에도 횃불을 끄지 않아도 되겠군.'},{speaker:'기록',text:'작은 초소에 다시 일상이 돌아왔다. 그러나 수림 너머의 파동은 아직 멈추지 않았다.'}]},
  forest:{title:'수림이 되찾은 숨결',scenes:[{speaker:'숲지기 엘레나',text:'들리니? 나무들이 더는 비명을 지르지 않아.'},{speaker:'약초사 세린',text:'새잎이 다시 돋기 시작했어. 수림이 너를 기억할 거야.'},{speaker:'기록',text:'고대 수림의 길이 다시 열리며 북쪽 설원으로 향하는 소식이 전해졌다.'}]},
  snow:{title:'북풍의 등불',scenes:[{speaker:'설원 사냥꾼 스벤',text:'감시탑 불이 다시 켜졌다. 이 빛이면 눈보라도 길을 삼키진 못해.'},{speaker:'구호병 에다',text:'길을 잃던 순례자들도 이제 돌아올 수 있겠네.'},{speaker:'기록',text:'설원의 길이 안정되자 남쪽 황금길의 상단들이 다시 움직이기 시작했다.'}]},
  desert:{title:'황금길의 재개방',scenes:[{speaker:'탐사대장 나라',text:'폐광과 약탈단 문제가 정리됐어. 황금길을 다시 열 수 있겠군.'},{speaker:'행상인 파라',text:'천막을 더 세워야겠네. 곧 상인들이 몰려올 거야.'},{speaker:'기록',text:'오래 멈춰 있던 황금길이 다시 이어졌고, 폐허에서 발견된 기록들이 사람들의 관심을 끌었다.'}]},
  ruins:{title:'망각에서 건져 올린 기록',scenes:[{speaker:'기록관 이오나',text:'별읽기 렌즈와 기록이 맞아떨어져. 과거의 균열은 화산에서 시작됐어.'},{speaker:'기록조사원 벨',text:'야영지를 임시 기록소로 바꾸자. 더는 이 조각들을 잃어선 안 돼.'},{speaker:'기록',text:'망각의 폐허가 조금씩 기록을 되찾으며 모든 시선은 홍염 화산으로 향했다.'}]},
  volcano:{title:'홍염 감시대의 새벽',scenes:[{speaker:'화산 감시관 하르켄',text:'진동이 약해졌다. 방열 장벽도 안정됐어. 네가 아니었다면 여기까지 버티지 못했겠지.'},{speaker:'장벽 기술자 베나',text:'감시대에 새 깃발을 올리자. 오늘은 우리가 살아남은 날이니까.'},{speaker:'기록',text:'여섯 지역의 길이 다시 이어졌다. 균열의 근원은 아직 남아 있지만, 대륙은 더 이상 침묵하지 않았다.'}]}
};
const DISCOVERY_POINTS = [
  {id:'plainsShrine',region:'plains',name:'오래된 수호석',x:1700,y:560},{id:'plainsBridge',region:'plains',name:'새벽강 첫 번째 다리',x:1485,y:685},{id:'plainsPond',region:'plains',name:'푸른 숨결 연못',x:1320,y:1360},{id:'plainsOutpost',region:'plains',name:'새벽 초소',x:1260,y:930},
  {id:'forestRoot',region:'forest',name:'천년 고목',x:1920,y:780},{id:'forestBridge',region:'forest',name:'수림 계류 다리',x:2810,y:1100},{id:'forestCaveMark',region:'forest',name:'메아리 동굴 입구',x:2480,y:1560},{id:'forestOutpost',region:'forest',name:'수림 감시소',x:2260,y:1260},
  {id:'snowWatch',region:'snow',name:'북풍 감시탑',x:5660,y:620},{id:'snowPond',region:'snow',name:'빙결 거울호수',x:5050,y:1290},{id:'snowPillar',region:'snow',name:'백은 돌기둥',x:4050,y:1040},{id:'snowOutpost',region:'snow',name:'백은 전초기지',x:4510,y:1040},
  {id:'desertOasis',region:'desert',name:'황금 오아시스',x:960,y:3520},{id:'desertMineMark',region:'desert',name:'금빛 폐광 입구',x:2050,y:3710},{id:'desertBones',region:'desert',name:'거대수의 뼈',x:2120,y:2620},{id:'desertCamp',region:'desert',name:'황금길 야영지',x:1740,y:3440},
  {id:'ruinsArchive',region:'ruins',name:'무너진 기록관',x:2920,y:2480},{id:'ruinsTowerMark',region:'ruins',name:'잊힌 관측탑',x:3850,y:3000},{id:'ruinsCreviceMark',region:'ruins',name:'무너진 벽의 틈',x:3610,y:3510},{id:'ruinsCamp',region:'ruins',name:'기록자 야영지',x:3240,y:3070},
  {id:'volcanoCrater',region:'volcano',name:'붉은 심장 분화구',x:5740,y:3380},{id:'volcanoGate',region:'volcano',name:'홍염 광산 관문',x:5010,y:2140},{id:'volcanoRift',region:'volcano',name:'폐허 균열',x:4520,y:2920},{id:'volcanoWatch',region:'volcano',name:'홍염 감시대',x:5160,y:2860},
  {id:'snowFrontierBeacon',region:'snow',name:'백야 변경 봉화',x:6780,y:520},{id:'snowFrontierRidge',region:'snow',name:'북방 빙벽 전망대',x:7810,y:1500},
  {id:'desertSouthCaravan',region:'desert',name:'남부 대상단 묘표',x:980,y:4660},{id:'desertGoldenCanyon',region:'desert',name:'황금 협곡 끝자락',x:2140,y:5230},
  {id:'ruinsSunkenArchive',region:'ruins',name:'침몰한 기록관',x:3380,y:4930},{id:'ruinsLastObelisk',region:'ruins',name:'마지막 기억의 오벨리스크',x:4080,y:5260},
  {id:'volcanoAshPillar',region:'volcano',name:'잿빛 심부 화염주',x:6150,y:4740},{id:'volcanoEastCaldera',region:'volcano',name:'동부 검댕 분화구',x:7580,y:5070}
];
const MINI_DUNGEON_DEFS = {
  echoCave:{name:'메아리 동굴',region:'forest',x:2480,y:1560,minLevel:5,width:1200,height:800,theme:'exploreCave',relic:'숲의 공명석',rewardGold:650,rewardXp:520,puzzles:[{id:'echoA',kind:'switch',name:'푸른 공명 스위치',x:330,y:235},{id:'echoB',kind:'switch',name:'녹색 공명 스위치',x:610,y:565}],door:{x:790,y:48,w:44,h:704},relicPos:{x:1050,y:400},mobs:['wolf','sprout']},
  dustMine:{name:'금빛 폐광',region:'desert',x:2050,y:3710,minLevel:10,width:1200,height:800,theme:'exploreMine',relic:'황금맥 나침반',rewardGold:980,rewardXp:760,puzzles:[{id:'mineLever',kind:'lever',name:'낡은 광차 레버',x:355,y:210},{id:'mineSwitch',kind:'switch',name:'압력 스위치',x:615,y:585}],door:{x:790,y:48,w:44,h:704},relicPos:{x:1050,y:400},mobs:['scorpion','desertRaider']},
  forgottenTower:{name:'잊힌 관측탑',region:'ruins',x:3850,y:3000,minLevel:13,width:1200,height:800,theme:'exploreTower',relic:'별읽기 렌즈',rewardGold:1320,rewardXp:1080,puzzles:[{id:'towerSwitch',kind:'switch',name:'별자리 스위치',x:340,y:220},{id:'towerLever',kind:'lever',name:'천구의 레버',x:620,y:570}],door:{x:790,y:48,w:44,h:704},relicPos:{x:1050,y:400},mobs:['skeleton','ruinSentinel']}
};
const TREASURE_CATALOG = [
  ...WORLD_CHESTS.map((c,i)=>({id:`chest:${c.id}`,region:c.region,name:`숨겨진 보물 ${i+1}`,clue:`${WORLD_REGIONS.find(r=>r.id===c.region)?.name||c.region} 어딘가의 보물상자`})),
  {id:'secret:forestRootTunnel',region:'forest',name:'고목 아래 비밀 보관함',clue:'거대한 고목의 뿌리 아래 숨은 길'},
  {id:'secret:ruinCrevice',region:'ruins',name:'무너진 벽의 비밀 보관함',clue:'갈라진 폐허 벽 너머'},
  {id:'secret:snowFrontierCrevice',region:'snow',name:'빙벽 아래 변경 보관함',clue:'북방 빙벽 아래 숨은 틈'},
  {id:'secret:volcanoAshTunnel',region:'volcano',name:'잿빛 용암굴 보관함',clue:'화산 심부 검댕 아래의 용암굴'},
  {id:'relic:echoCave',region:'forest',name:'숲의 공명석',clue:'메아리 동굴의 봉인문 뒤'},
  {id:'relic:dustMine',region:'desert',name:'황금맥 나침반',clue:'금빛 폐광의 잠긴 작업구'},
  {id:'relic:forgottenTower',region:'ruins',name:'별읽기 렌즈',clue:'잊힌 관측탑 최상층'}
];
const NPCS = {
  // v8-13: 중앙 광장을 비우고 기능별 거리로 분산 배치
  merchant: { x: 505, y: 690, name: '상인 리오' },
  blacksmith: { x: 650, y: 835, name: '대장장이 브람' },
  banker: { x: 835, y: 720, name: '창고지기 미나' },
  quest: { x: 720, y: 395, name: '장로 아리아' },
  dungeon: { x: 900, y: 625, name: '던전 관리인 세라' },
  raid: { x: 1045, y: 600, name: '레이드 안내인 카인' },
  auction: { x: 430, y: 635, name: '경매인 벨라' },
  post: { x: 600, y: 545, name: '우편관 로웬' },
  stablemaster: { x: 1040, y: 735, name: '마구간지기 루카' },
  stylist: { x: 360, y: 850, name: '스타일리스트 루미' }
};
// v7-7: 외형 커스터마이징 / 코스튬 / 무기 외형 / 날개 / 오라 / 염색
const APPEARANCE_OPTIONS = {
  genders:['male','female'],
  hairstyles:['short','spiky','bob','long','ponytail'],
  faces:['calm','sharp','cheerful','stern'],
  skinColors:['#f2c9aa','#e7b58f','#c98f68','#9c6648','#6e4636'],
  hairColors:['#25242a','#5d4037','#8b5a2b','#d9bd73','#c75050','#5272b8','#7652a8','#d7d9e1'],
  dyeColors:['#d8d8d8','#20252b','#b83f45','#d17a32','#d6b94e','#4b9b69','#3978b8','#7b4db0','#d88da8','#eae5d5']
};
const COSMETIC_DEFS = {
  adventurer:{slot:'costume',name:'초보 모험가 복장',cost:0,color:'#6f8c68',starter:true},
  royalKnight:{slot:'costume',name:'왕실 기사 예복',cost:2400,color:'#aeb8c5'},
  forestRanger:{slot:'costume',name:'고대 수림 추적복',cost:2200,color:'#4c7750'},
  arcaneRobe:{slot:'costume',name:'비전 마도 예복',cost:2600,color:'#5d59a8'},
  shadowSuit:{slot:'costume',name:'월영 암행복',cost:2500,color:'#2f3145'},
  frostCoat:{slot:'costume',name:'백은 설원 코트',cost:3000,color:'#91b5c7'},
  desertSilk:{slot:'costume',name:'황금 사막 의상',cost:3000,color:'#ba8b4f'},
  dragonArmor:{slot:'costume',name:'홍염룡 전투복',cost:5200,color:'#913f34'},

  classicWeapon:{slot:'weaponSkin',name:'기본 무기 외형',cost:0,color:'#dce4e8',starter:true},
  moonsteel:{slot:'weaponSkin',name:'월광강 무기',cost:1800,color:'#9fc8ff'},
  crystal:{slot:'weaponSkin',name:'비전 수정 무기',cost:2400,color:'#c39cff'},
  inferno:{slot:'weaponSkin',name:'홍염 무기',cost:3200,color:'#ff8559'},
  ancientGold:{slot:'weaponSkin',name:'고대 황금 무기',cost:4200,color:'#ffd36b'},

  fairyWing:{slot:'wings',name:'숲의 요정 날개',cost:1800,color:'#90e8b2'},
  frostWing:{slot:'wings',name:'빙정 날개',cost:3200,color:'#9bd9ff'},
  flameWing:{slot:'wings',name:'홍염 날개',cost:4600,color:'#ff865a'},
  voidWing:{slot:'wings',name:'심연 날개',cost:5200,color:'#b27cff'},

  breezeAura:{slot:'aura',name:'산들바람 오라',cost:900,color:'#8fe0b1'},
  arcaneAura:{slot:'aura',name:'비전 오라',cost:1800,color:'#a791ff'},
  infernoAura:{slot:'aura',name:'홍염 오라',cost:2600,color:'#ff8d5f'},
  legendaryAura:{slot:'aura',name:'전설의 황금 오라',cost:4800,color:'#ffd76e'}
};
const COSMETIC_SLOTS=['costume','weaponSkin','wings','aura'];
const RAID_SIZE = { width: 1700, height: 1100, theme: 'raid' };
const GUILD_RAID_SIZE = { width: 1800, height: 1100, theme: 'guildRaid' };
const MAX_LEVEL = 99;
const TOWER_SIZE = { width: 1850, height: 1080, theme: 'tower' };
const WEEKLY_RAID_SIZE = { width: 2100, height: 1250, theme: 'weeklyRaid' };
const SEASON_ID = 'S1_ETHER_ASCENSION';
const SEASON_MAX_TIER = 30;
const TITLE_DEFS = {
  rookie:{name:'새벽의 모험가'},forestProven:{name:'수림의 증명자'},maxLevel:{name:'한계에 도달한 자'},tower10:{name:'십층 돌파자'},tower25:{name:'탑의 정복자'},tower50:{name:'무한에 도전하는 자'},
  weeklyRaid:{name:'천공 파쇄자'},legendary:{name:'전설의 수집가'},wealth:{name:'황금손'},nightmare:{name:'악몽 사냥꾼'},hell:{name:'지옥 귀환자'},seasonMaster:{name:'에테르의 선구자'}
};
const ACHIEVEMENT_DEFS = {
  maxLevel:{name:'끝이 아닌 시작',desc:'캐릭터 Lv.99 달성',title:'maxLevel',gold:3000},
  tower10:{name:'열 번째 문',desc:'무한의 탑 10층 돌파',title:'tower10',gold:1200},
  tower25:{name:'탑의 중턱',desc:'무한의 탑 25층 돌파',title:'tower25',gold:3000},
  tower50:{name:'무한의 증명',desc:'무한의 탑 50층 돌파',title:'tower50',gold:7000},
  weeklyRaid:{name:'주간의 영웅',desc:'주간 레이드 보상 획득',title:'weeklyRaid',gold:4500},
  legendary:{name:'황금빛 전설',desc:'전설 장비 착용',title:'legendary',gold:1800},
  wealth:{name:'쌓여가는 부',desc:'50,000G 보유',title:'wealth',gold:1000},
  nightmare:{name:'악몽을 걷는 자',desc:'악몽 던전 클리어',title:'nightmare',gold:2200},
  hell:{name:'지옥에서 돌아온 자',desc:'지옥 던전 클리어',title:'hell',gold:5000},
  seasonMaster:{name:'시즌의 끝',desc:'시즌 티어 30 달성',title:'seasonMaster',gold:8000}
};
const MASTERY_NODES = {
  power:{name:'초월의 힘',desc:'포인트당 공격력 +0.5%'},vitality:{name:'초월의 생명',desc:'포인트당 최대 HP +0.6%'},haste:{name:'초월의 기민함',desc:'포인트당 이동속도 +0.8'},fortune:{name:'초월의 행운',desc:'포인트당 치명타 +0.2%'}
};
const GUILD_QUEST_DEFS = [
  {id:'hunt',name:'길드 토벌 작전',event:'kill',goal:30,rewardXp:220,rewardGold:500,desc:'길드원이 몬스터 30마리 처치'},
  {id:'dungeon',name:'길드 던전 원정',event:'dungeon',goal:3,rewardXp:320,rewardGold:750,desc:'길드원이 던전 3회 클리어'},
  {id:'raid',name:'길드 레이드 훈련',event:'raid',goal:1,rewardXp:450,rewardGold:1000,desc:'길드원이 레이드 1회 클리어'}
];

const CLASS_DEFS = {
  warrior: { name:'전사', baseHp:170, hpPerLevel:22, baseAttack:24, attackPerLevel:4, speed:205, crit:.08, basicCd:470, skillCd:5000, skillName:'회전 베기' },
  archer:  { name:'궁수', baseHp:120, hpPerLevel:15, baseAttack:21, attackPerLevel:3, speed:225, crit:.13, basicCd:520, skillCd:5000, skillName:'다중 사격' },
  mage:    { name:'마법사', baseHp:108, hpPerLevel:13, baseAttack:27, attackPerLevel:5, speed:210, crit:.07, basicCd:610, skillCd:5600, skillName:'화염 폭발' },
  rogue:   { name:'도적', baseHp:116, hpPerLevel:14, baseAttack:19, attackPerLevel:3, speed:245, crit:.19, basicCd:290, skillCd:4300, skillName:'그림자 습격' },
  cleric:  { name:'성직자', baseHp:142, hpPerLevel:18, baseAttack:22, attackPerLevel:4, speed:212, crit:.09, basicCd:520, skillCd:5000, skillName:'성광탄' },
  spear:   { name:'창술사', baseHp:148, hpPerLevel:18, baseAttack:23, attackPerLevel:4, speed:232, crit:.12, basicCd:390, skillCd:4500, skillName:'관통 찌르기' }
};


// v6: 2차 전직 / 액티브 스킬 / 상태이상 / 제작·재련 / 던전 난이도
const ADVANCED_CLASSES = {
  knight:{base:'warrior',name:'기사',desc:'방어와 생존에 특화된 전위 수호자',hpPct:.20,atkPct:.06,def:14,speed:-4,crit:0,skillMul:.05,skills:['holySlash','guardianRoar']},
  berserker:{base:'warrior',name:'광전사',desc:'체력을 공격력과 치명타로 바꾸는 폭발형 근접 딜러',hpPct:-.08,atkPct:.22,def:-2,speed:8,crit:.06,skillMul:.08,skills:['bloodCleave','frenzySlash']},
  sniper:{base:'archer',name:'저격수',desc:'긴 사거리와 강력한 단일 치명타에 특화',hpPct:0,atkPct:.16,def:0,speed:-8,crit:.12,skillMul:.08,skills:['snipe','piercingVolley']},
  ranger:{base:'archer',name:'사냥꾼',desc:'기동성과 독·빙결 상태이상으로 적을 제어',hpPct:.05,atkPct:.08,def:3,speed:18,crit:.05,skillMul:.06,skills:['poisonVolley','hunterTrap']},
  elementalist:{base:'mage',name:'원소술사',desc:'화염·냉기·번개를 이용한 광역 마법 전문가',hpPct:.04,atkPct:.18,def:2,speed:2,crit:.03,skillMul:.14,skills:['meteor','chainLightning']},
  warlock:{base:'mage',name:'흑마법사',desc:'독과 저주로 지속 피해를 누적하는 마법사',hpPct:.10,atkPct:.12,def:5,speed:0,crit:.07,skillMul:.10,skills:['shadowBolt','curseBlast']},
  assassin:{base:'rogue',name:'암살자',desc:'치명타와 처형 피해에 집중한 순간 폭딜 직업',hpPct:-.03,atkPct:.16,def:0,speed:12,crit:.12,skillMul:.10,skills:['execute','smokeAssault']},
  shadowblade:{base:'rogue',name:'그림자검사',desc:'출혈과 연속 공격을 사용하는 안정적인 근접 딜러',hpPct:.07,atkPct:.12,def:5,speed:8,crit:.06,skillMul:.15,skills:['moonSlash','bleedDance']},
  paladin:{base:'cleric',name:'성기사',desc:'성광과 방패의 힘으로 전열을 지키며 적을 파쇄하는 수호 전직',hpPct:.22,atkPct:.08,def:13,speed:-3,crit:.01,skillMul:.08,skills:['radiantCharge','aegisBurst']},
  highpriest:{base:'cleric',name:'신관',desc:'강력한 성역과 심판 마법으로 회복과 광역 공격을 동시에 수행',hpPct:.10,atkPct:.16,def:5,speed:4,crit:.04,skillMul:.13,skills:['divineRay','sacredNova']},
  dragoon:{base:'spear',name:'용기사',desc:'도약과 용의 기운을 창에 실어 넓은 범위를 압도하는 공격 전직',hpPct:.10,atkPct:.17,def:6,speed:8,crit:.05,skillMul:.11,skills:['dragonLance','skyfallDive']},
  speardemon:{base:'spear',name:'창귀',desc:'혈기와 잔영을 이용해 빠른 연속 찌르기와 출혈을 누적하는 전직',hpPct:-.02,atkPct:.21,def:1,speed:18,crit:.10,skillMul:.14,skills:['bloodSpear','phantomImpale']}
};
const ADVANCEMENT_CHOICES={
  warrior:['knight','berserker'], archer:['sniper','ranger'], mage:['elementalist','warlock'], rogue:['assassin','shadowblade'],
  cleric:['paladin','highpriest'], spear:['dragoon','speardemon']
};
const ACTIVE_SKILLS={
  whirlwind:{base:'warrior',name:'회전 베기',desc:'주변 적을 베고 출혈을 부여',cd:5000,kind:'circle',radius:130,mult:1.50,effect:'whirlwind',status:{id:'bleed',duration:5000,tickMul:.16}},
  shieldBash:{base:'warrior',name:'방패 강타',desc:'전방 적을 기절시키는 짧은 돌진 공격',cd:4300,kind:'line',range:135,width:55,maxHits:2,mult:.95,effect:'slash',status:{id:'stun',duration:1000}},
  multishot:{base:'archer',name:'다중 사격',desc:'넓은 직선 범위에 화살을 퍼붓는다',cd:5000,kind:'line',range:430,width:110,maxHits:8,mult:1.28,effect:'multishot'},
  cripplingArrow:{base:'archer',name:'빙결 화살',desc:'조준 보정이 적용되는 강한 한 발로 적의 이동속도를 크게 낮춘다',cd:4200,kind:'line',range:470,width:52,maxHits:1,mult:1.15,effect:'arrow',status:{id:'freeze',duration:3200}},
  fireBurst:{base:'mage',name:'화염 폭발',desc:'전방 지점에 폭발을 일으켜 화상을 부여',cd:5600,kind:'area',range:190,radius:135,mult:1.72,effect:'explosion',status:{id:'burn',duration:5000,tickMul:.18}},
  frostNova:{base:'mage',name:'서리 파동',desc:'주변 적을 얼려 이동을 방해한다',cd:4700,kind:'circle',radius:120,mult:1.05,effect:'magic',status:{id:'freeze',duration:3500}},
  shadowStrike:{base:'rogue',name:'그림자 습격',desc:'가까운 적 뒤로 순간이동해 큰 피해',cd:4300,kind:'blink',range:280,mult:2.25,effect:'blink'},
  poisonBlade:{base:'rogue',name:'맹독 칼날',desc:'빠른 근접 공격으로 독을 누적',cd:3600,kind:'line',range:105,width:65,maxHits:2,mult:1.20,effect:'slash',status:{id:'poison',duration:6000,tickMul:.13}},
  holySlash:{advanced:'knight',name:'성광 참격',desc:'전방을 크게 베며 자신을 소량 회복',cd:6500,kind:'line',range:220,width:85,maxHits:5,mult:1.85,effect:'slash',healPct:.08},
  guardianRoar:{advanced:'knight',name:'수호자의 포효',desc:'주변 적을 기절시키고 잠시 버틴다',cd:8500,kind:'circle',radius:155,mult:.82,effect:'whirlwind',status:{id:'stun',duration:1400},guardMs:2200},
  bloodCleave:{advanced:'berserker',name:'피의 가르기',desc:'강한 범위 참격으로 깊은 출혈을 남긴다',cd:6200,kind:'circle',radius:145,mult:2.05,effect:'whirlwind',status:{id:'bleed',duration:7000,tickMul:.22}},
  frenzySlash:{advanced:'berserker',name:'광란 연참',desc:'전방 적 다수를 연속으로 베어 폭발적인 피해',cd:7200,kind:'line',range:200,width:95,maxHits:6,mult:2.20,effect:'slash'},
  snipe:{advanced:'sniper',name:'저격',desc:'조준 보정이 강하게 적용되는 장거리 단일 공격',cd:8000,kind:'line',range:690,width:46,maxHits:1,mult:3.15,effect:'arrow'},
  piercingVolley:{advanced:'sniper',name:'관통 연사',desc:'넓어진 직선을 관통하는 연속 사격',cd:6600,kind:'line',range:590,width:88,maxHits:8,mult:1.65,effect:'multishot'},
  poisonVolley:{advanced:'ranger',name:'독화살 폭우',desc:'넓은 범위의 적에게 독을 부여',cd:6500,kind:'line',range:500,width:145,maxHits:10,mult:1.42,effect:'multishot',status:{id:'poison',duration:6500,tickMul:.15}},
  hunterTrap:{advanced:'ranger',name:'빙결 덫',desc:'전방 지역을 공격하고 빙결시킨다',cd:7200,kind:'area',range:180,radius:120,mult:1.30,effect:'magic',status:{id:'freeze',duration:4500}},
  meteor:{advanced:'elementalist',name:'메테오',desc:'거대한 화염 폭발과 강한 화상 피해',cd:9000,kind:'area',range:260,radius:165,mult:2.55,effect:'explosion',status:{id:'burn',duration:7000,tickMul:.23}},
  chainLightning:{advanced:'elementalist',name:'연쇄 번개',desc:'넓은 범위에 번개를 터뜨려 짧게 기절',cd:7200,kind:'area',range:210,radius:175,mult:1.75,effect:'magic',status:{id:'stun',duration:700}},
  shadowBolt:{advanced:'warlock',name:'암흑 탄환',desc:'저주가 깃든 탄환으로 긴 독 피해를 부여',cd:5200,kind:'line',range:470,width:45,maxHits:3,mult:1.82,effect:'magic',status:{id:'poison',duration:8000,tickMul:.17}},
  curseBlast:{advanced:'warlock',name:'저주의 폭발',desc:'전방 범위에 저주성 지속 피해를 남긴다',cd:7800,kind:'area',range:210,radius:145,mult:1.55,effect:'explosion',status:{id:'poison',duration:9000,tickMul:.19}},
  execute:{advanced:'assassin',name:'처형',desc:'약해진 적에게 치명적인 순간이동 공격',cd:7800,kind:'blink',range:330,mult:2.75,finisher:true,effect:'blink'},
  smokeAssault:{advanced:'assassin',name:'연막 난무',desc:'주변 적을 빠르게 베고 잠시 기절시킨다',cd:7000,kind:'circle',radius:135,mult:1.85,effect:'whirlwind',status:{id:'stun',duration:650}},
  moonSlash:{advanced:'shadowblade',name:'월영 참격',desc:'길게 베어 다수에게 출혈을 부여',cd:5900,kind:'line',range:240,width:85,maxHits:6,mult:1.92,effect:'slash',status:{id:'bleed',duration:6500,tickMul:.18}},
  bleedDance:{advanced:'shadowblade',name:'혈무',desc:'주변 적에게 연속 출혈 피해',cd:7600,kind:'circle',radius:150,mult:2.05,effect:'whirlwind',status:{id:'bleed',duration:8000,tickMul:.20}},
  holyBolt:{base:'cleric',name:'성광탄',desc:'전방의 적을 꿰뚫는 빛의 탄환을 발사한다',cd:4100,kind:'line',range:410,width:52,maxHits:3,mult:1.32,effect:'magic'},
  sanctuary:{base:'cleric',name:'소성역',desc:'주변을 정화하며 적에게 피해를 주고 자신을 회복한다',cd:6200,kind:'circle',radius:145,mult:1.05,effect:'magic',healPct:.10,guardMs:1200},
  piercingThrust:{base:'spear',name:'관통 찌르기',desc:'긴 창으로 전방 적들을 일직선으로 꿰뚫는다',cd:4100,kind:'line',range:245,width:58,maxHits:5,mult:1.52,effect:'slash'},
  vaultStrike:{base:'spear',name:'비룡 돌진',desc:'전방 적에게 순식간에 파고들어 강한 찌르기를 가한다',cd:5200,kind:'blink',range:300,mult:2.05,effect:'blink',status:{id:'stun',duration:500}},
  radiantCharge:{advanced:'paladin',name:'성광 돌진',desc:'성광을 두르고 전방을 꿰뚫으며 적을 기절시킨다',cd:6500,kind:'line',range:300,width:90,maxHits:6,mult:1.92,effect:'slash',status:{id:'stun',duration:900},guardMs:1600},
  aegisBurst:{advanced:'paladin',name:'이지스 폭발',desc:'신성한 방패를 폭발시켜 주변 적을 밀어내고 자신을 회복한다',cd:8200,kind:'circle',radius:175,mult:1.55,effect:'whirlwind',status:{id:'stun',duration:1100},healPct:.12,guardMs:2400},
  divineRay:{advanced:'highpriest',name:'천상의 광선',desc:'전방에 강력한 성광 광선을 발사해 다수의 적을 심판한다',cd:6800,kind:'line',range:560,width:72,maxHits:8,mult:2.05,effect:'magic'},
  sacredNova:{advanced:'highpriest',name:'신성 폭발',desc:'넓은 성역을 폭발시켜 적에게 피해를 주고 자신을 크게 회복한다',cd:8600,kind:'area',range:260,radius:190,mult:1.82,effect:'explosion',healPct:.16,status:{id:'stun',duration:650}},
  dragonLance:{advanced:'dragoon',name:'용아창',desc:'용의 기운을 두른 창으로 전방을 길게 관통한다',cd:6500,kind:'line',range:390,width:88,maxHits:8,mult:2.12,effect:'slash',status:{id:'burn',duration:4500,tickMul:.12}},
  skyfallDive:{advanced:'dragoon',name:'천룡낙',desc:'적이 있는 지점으로 뛰어들어 강력한 착지 충격을 일으킨다',cd:7800,kind:'area',range:330,radius:175,mult:2.28,effect:'explosion',status:{id:'stun',duration:850}},
  bloodSpear:{advanced:'speardemon',name:'혈창난무',desc:'전방을 빠르게 연속 찌르며 깊은 출혈을 남긴다',cd:5900,kind:'line',range:285,width:78,maxHits:7,mult:2.02,effect:'slash',status:{id:'bleed',duration:7200,tickMul:.20}},
  phantomImpale:{advanced:'speardemon',name:'귀영관통',desc:'적의 사각으로 파고들어 잔영과 함께 치명적인 관통 공격을 가한다',cd:7200,kind:'blink',range:360,mult:2.85,effect:'blink',status:{id:'bleed',duration:8000,tickMul:.22},finisher:true}
};
const BASE_ACTIVE_SKILLS={warrior:['whirlwind','shieldBash'],archer:['multishot','cripplingArrow'],mage:['fireBurst','frostNova'],rogue:['shadowStrike','poisonBlade'],cleric:['holyBolt','sanctuary'],spear:['piercingThrust','vaultStrike']};
const CLASS_ULTIMATES={
  warrior:{id:'worldbreaker',name:'천지개벽',desc:'검을 내리쳐 주변의 적을 3연속으로 베고 마지막 충격파로 기절시킨다.',color:'#f2c779',kind:'self',radius:285,mults:[1.05,1.20,2.55],status:{id:'stun',duration:1400},guardMs:2600,breakMul:1.20},
  archer:{id:'starfallRain',name:'성천낙우',desc:'전방 지정 지점에 별빛 화살비를 4차례 쏟아붓고 적을 얼린다.',color:'#b9e89d',kind:'area',range:570,radius:235,mults:[.90,1.00,1.10,1.45],status:{id:'freeze',duration:2600},breakMul:1.05},
  mage:{id:'aetherCataclysm',name:'에테르 종말',desc:'전방의 에테르를 붕괴시켜 거대한 마력 폭발을 일으키고 화상과 기절을 남긴다.',color:'#b7a6ff',kind:'area',range:470,radius:255,mults:[1.65,3.55],status:{id:'burn',duration:7200,tickMul:.24},extraStatus:{id:'stun',duration:900},breakMul:1.15},
  rogue:{id:'eclipseRequiem',name:'월식 절명무',desc:'적의 그림자 뒤로 사라져 주변을 5연속으로 베고 깊은 출혈을 남긴다.',color:'#e4a6f2',kind:'blinkArea',range:365,radius:195,mults:[.65,.72,.80,.92,1.82],status:{id:'bleed',duration:7600,tickMul:.21},breakMul:1.10},
  cleric:{id:'genesisSanctum',name:'창세성역',desc:'거대한 성역을 펼쳐 적을 심판하고 자신의 생명력을 회복한다.',color:'#f4df9b',kind:'self',radius:285,mults:[1.05,1.45,2.65],status:{id:'stun',duration:950},healPct:.20,guardMs:2800,breakMul:1.18},
  spear:{id:'heavenPiercer',name:'천공일섬',desc:'창끝에 모든 기운을 모아 전방을 가르는 초장거리 관통 일격을 날린다.',color:'#83d8d1',kind:'line',range:790,width:108,maxHits:12,mults:[4.25],status:{id:'stun',duration:650},breakMul:1.55}
};
const ADVANCED_ULTIMATES={
  knight:{id:'heavenlyBulwark',name:'천성결계',desc:'성광의 방벽을 폭발시켜 적을 파쇄하고 자신과 주변 전투 흐름을 안정시킨다.',color:'#ffe2a3',kind:'self',radius:320,mults:[.85,1.15,2.25],status:{id:'stun',duration:1800},guardMs:4800,healPct:.18,breakMul:1.65},
  berserker:{id:'bloodRagnarok',name:'혈천멸참',desc:'피의 기세를 검에 모아 세 번의 초대형 참격으로 전장을 갈라 버린다.',color:'#ff8c83',kind:'self',radius:305,mults:[1.20,1.55,3.65],status:{id:'bleed',duration:9000,tickMul:.27},breakMul:1.45},
  sniper:{id:'astralPiercer',name:'성단관통',desc:'한 점에 별빛을 압축해 전방 모든 적을 꿰뚫는 초장거리 결전탄을 발사한다.',color:'#ffe7a1',kind:'line',range:900,width:92,maxHits:12,mults:[4.85],status:{id:'stun',duration:700},breakMul:1.85},
  ranger:{id:'wildHuntDomain',name:'천궁수렵장',desc:'넓은 사냥터를 펼쳐 독화살과 냉기 화살을 연속으로 쏟아붓는다.',color:'#aee997',kind:'area',range:630,radius:275,mults:[.72,.82,.94,1.08,1.72],status:{id:'poison',duration:9000,tickMul:.18},extraStatus:{id:'freeze',duration:2400},breakMul:1.10},
  elementalist:{id:'triuneApocalypse',name:'삼원대종말',desc:'화염·빙결·번개 세 원소를 한 지점에 충돌시켜 거대한 종말 폭발을 일으킨다.',color:'#c3b2ff',kind:'area',range:540,radius:310,mults:[1.65,2.15,4.15],status:{id:'burn',duration:8500,tickMul:.27},extraStatus:{id:'stun',duration:1200},breakMul:1.45},
  warlock:{id:'abyssEclipse',name:'심연식',desc:'적들의 생명력을 삼키는 심연의 식을 펼쳐 저주를 폭발시키고 일부 생명력을 흡수한다.',color:'#b789e8',kind:'area',range:500,radius:285,mults:[1.25,1.55,2.95],status:{id:'poison',duration:11000,tickMul:.23},healPct:.16,breakMul:1.25},
  assassin:{id:'zeroHourExecution',name:'무영천살',desc:'시간이 멈춘 듯한 순간에 적의 그림자를 연속으로 가르고 마지막 일격으로 처형한다.',color:'#f2b4ff',kind:'blinkArea',range:435,radius:215,mults:[.72,.80,.90,1.02,2.75],status:{id:'bleed',duration:9000,tickMul:.24},executeThreshold:.35,executeMult:1.45,breakMul:1.30},
  shadowblade:{id:'crimsonMoonDance',name:'홍월혈무',desc:'붉은 달의 궤적을 따라 주변을 베어내며 깊은 출혈과 파쇄를 누적한다.',color:'#ff9bc1',kind:'blinkArea',range:390,radius:245,mults:[.82,.92,1.05,1.22,2.35],status:{id:'bleed',duration:10500,tickMul:.25},breakMul:1.55},
  paladin:{id:'solarCrusade',name:'태양성전',desc:'성광의 방패와 검을 동시에 폭발시켜 주변 적을 무너뜨리고 강력한 수호 효과를 얻는다.',color:'#ffe6a5',kind:'self',radius:335,mults:[1.15,1.65,3.35],status:{id:'stun',duration:1850},healPct:.20,guardMs:5200,breakMul:1.75},
  highpriest:{id:'miracleGenesis',name:'기적창세',desc:'하늘에서 거대한 성광을 내려 넓은 범위를 정화하고 자신을 대폭 회복한다.',color:'#fff1bc',kind:'area',range:520,radius:315,mults:[1.20,1.70,3.10],status:{id:'stun',duration:1050},healPct:.35,guardMs:2200,breakMul:1.30},
  dragoon:{id:'dragonfall',name:'용천강림',desc:'용의 형상을 두른 채 전장에 낙하해 거대한 폭발과 화상을 일으킨다.',color:'#74d4c8',kind:'area',range:520,radius:295,mults:[1.30,1.85,3.75],status:{id:'burn',duration:8000,tickMul:.24},extraStatus:{id:'stun',duration:1100},breakMul:1.55},
  speardemon:{id:'ghostHundredSpear',name:'귀창백연',desc:'수십 개의 잔영 창격으로 적들을 꿰뚫고 마지막 일격으로 깊은 출혈을 남긴다.',color:'#df7fa8',kind:'blinkArea',range:430,radius:245,mults:[.65,.72,.82,.92,1.05,1.22,2.75],status:{id:'bleed',duration:11000,tickMul:.26},breakMul:1.60}
};
const ULTIMATE_TREE_NODES={
  power:{name:'극의 · 위력',desc:'궁극기 피해 +8% / Lv.',max:5},
  charge:{name:'극의 · 충전',desc:'궁극기 게이지 획득량 +8% / Lv.',max:5},
  rupture:{name:'극의 · 파쇄',desc:'궁극기 사용 중 보스 BREAK 피해 +12% / Lv.',max:5},
  focus:{name:'극의 · 집중',desc:'궁극기 범위/폭 +4% 및 상태이상 지속 +4% / Lv.',max:5}
};
const defaultUltimateTree=saved=>Object.fromEntries(Object.entries(ULTIMATE_TREE_NODES).map(([id,n])=>[id,Math.max(0,Math.min(n.max,Number(saved?.[id])||0))]));
const ultimateForPlayer=p=>ADVANCED_ULTIMATES[p?.advancedClass]||CLASS_ULTIMATES[p?.classId]||CLASS_ULTIMATES.warrior;
function ultimateModifiers(p){const t=p?.ultimateTree||{};return{damage:1+(t.power||0)*.08,charge:1+(t.charge||0)*.08,break:1+(t.rupture||0)*.12,focus:1+(t.focus||0)*.04};}
const ULTIMATE_BY_ID=Object.fromEntries([...Object.values(CLASS_ULTIMATES),...Object.values(ADVANCED_ULTIMATES)].map(x=>[x.id,x]));
const STATUS_DEFS={bleed:{name:'출혈'},burn:{name:'화상'},poison:{name:'독'},freeze:{name:'빙결'},stun:{name:'기절'}};
const DIFFICULTIES={
  normal:{name:'일반',hp:1,attack:1,reward:1,rarity:0,material:1},
  hard:{name:'어려움',hp:1.65,attack:1.30,reward:1.45,rarity:.16,material:2},
  nightmare:{name:'악몽',hp:2.60,attack:1.80,reward:2.20,rarity:.34,material:3},
  hell:{name:'지옥',hp:4.10,attack:2.45,reward:3.50,rarity:.56,material:4}
};
const BALANCE_PROFILE={
  version:'8.5',target:{earlyLevelMinutes:'6~10분/레벨',fieldNormalTtk:'3~7 기본 공격',dungeonBossMinutes:'2~4분 파티',raidMinutes:'5~9분'},
  loot:{potionChance:.20,itemChance:.16,bossItemChance:1,vendorSellRate:.42,potionCost:55,shopMarkup:1.35},
  rarity:{legendary:.004,epic:.045,rare:.18},
  critCap:.65
};
const MATERIAL_DEFS={
  slimeGel:{name:'슬라임 젤'},beastFang:{name:'야수의 송곳니'},goblinScrap:{name:'고블린 부품'},orcCore:{name:'오크의 핵'},abyssShard:{name:'심연 파편'},flameCore:{name:'홍염 코어'},dragonScale:{name:'용의 비늘'},reforgeStone:{name:'재련석'},
  ironOre:{name:'철광석'},silverOre:{name:'은광석'},mithrilOre:{name:'미스릴 광석'},oakLog:{name:'참나무 원목'},ancientWood:{name:'고대수 원목'},frostWood:{name:'서리목'},greenHerb:{name:'푸른 약초'},frostHerb:{name:'서리꽃'},sunHerb:{name:'태양초'},fireHerb:{name:'화염초'},riverFish:{name:'강송어'},forestFish:{name:'은빛 잉어'},frostFish:{name:'빙어'},lavaFish:{name:'홍염어'},steelIngot:{name:'강철 주괴'},herbEssence:{name:'약초 정수'}
};
const LIFE_SKILL_DEFS={
  mining:{name:'채광',icon:'⛏️'},logging:{name:'벌목',icon:'🪓'},fishing:{name:'낚시',icon:'🎣'},herbalism:{name:'약초 채집',icon:'🌿'},
  cooking:{name:'요리',icon:'🍳'},alchemy:{name:'연금술',icon:'⚗️'},smithing:{name:'대장기술',icon:'🔨'}
};
const LIFE_NODE_DEFS=[
  {id:'mine01',skill:'mining',mat:'ironOre',name:'철 광맥',x:1420,y:1320,region:'plains',req:1},{id:'mine02',skill:'mining',mat:'ironOre',name:'철 광맥',x:2060,y:1640,region:'forest',req:1},{id:'mine03',skill:'mining',mat:'silverOre',name:'은 광맥',x:4080,y:1130,region:'snow',req:5},{id:'mine04',skill:'mining',mat:'silverOre',name:'은 광맥',x:3220,y:3440,region:'ruins',req:5},{id:'mine05',skill:'mining',mat:'mithrilOre',name:'미스릴 광맥',x:5400,y:3480,region:'volcano',req:10},
  {id:'log01',skill:'logging',mat:'oakLog',name:'참나무',x:1880,y:930,region:'forest',req:1},{id:'log02',skill:'logging',mat:'oakLog',name:'참나무',x:2640,y:1720,region:'forest',req:1},{id:'log03',skill:'logging',mat:'ancientWood',name:'고대수',x:3100,y:920,region:'forest',req:6},{id:'log04',skill:'logging',mat:'frostWood',name:'서리목',x:4460,y:980,region:'snow',req:8},{id:'log05',skill:'logging',mat:'frostWood',name:'서리목',x:5580,y:980,region:'snow',req:8},
  {id:'herb01',skill:'herbalism',mat:'greenHerb',name:'푸른 약초',x:1180,y:1450,region:'plains',req:1},{id:'herb02',skill:'herbalism',mat:'greenHerb',name:'푸른 약초',x:2330,y:1150,region:'forest',req:1},{id:'herb03',skill:'herbalism',mat:'frostHerb',name:'서리꽃',x:5200,y:1360,region:'snow',req:6},{id:'herb04',skill:'herbalism',mat:'sunHerb',name:'태양초',x:1720,y:3660,region:'desert',req:7},{id:'herb05',skill:'herbalism',mat:'fireHerb',name:'화염초',x:5030,y:2510,region:'volcano',req:10},
  {id:'fish01',skill:'fishing',mat:'riverFish',name:'초원 낚시터',x:1240,y:880,region:'plains',req:1},{id:'fish02',skill:'fishing',mat:'forestFish',name:'수림 낚시터',x:2840,y:760,region:'forest',req:3},{id:'fish03',skill:'fishing',mat:'frostFish',name:'설원 낚시터',x:5750,y:610,region:'snow',req:7},{id:'fish04',skill:'fishing',mat:'lavaFish',name:'용암 낚시터',x:5780,y:3190,region:'volcano',req:12},
  {id:'mine06',skill:'mining',mat:'silverOre',name:'북방 은 광맥',x:7040,y:1160,region:'snow',req:8},{id:'log06',skill:'logging',mat:'frostWood',name:'백야 서리목',x:7560,y:820,region:'snow',req:10},
  {id:'herb06',skill:'herbalism',mat:'sunHerb',name:'협곡 태양초',x:1620,y:4720,region:'desert',req:9},{id:'mine07',skill:'mining',mat:'silverOre',name:'남부 협곡 은광',x:2210,y:4920,region:'desert',req:9},
  {id:'mine08',skill:'mining',mat:'mithrilOre',name:'침몰 미스릴 광맥',x:3970,y:4810,region:'ruins',req:12},{id:'herb07',skill:'herbalism',mat:'fireHerb',name:'잿빛 화염초',x:6420,y:4860,region:'volcano',req:12},
  {id:'mine09',skill:'mining',mat:'mithrilOre',name:'심부 미스릴 광맥',x:7300,y:4700,region:'volcano',req:14},{id:'fish05',skill:'fishing',mat:'lavaFish',name:'심부 용암 낚시터',x:7750,y:5200,region:'volcano',req:15}
];
const LIFE_RECIPES={
  campMeal:{name:'모험가 정식',profession:'cooking',req:1,cost:60,mats:{riverFish:2,greenHerb:1},result:{kind:'potion',count:2},desc:'회복 물약 2개를 만든다.'},
  frostMeal:{name:'설원 특선 요리',profession:'cooking',req:7,cost:160,mats:{frostFish:2,frostHerb:1},result:{kind:'gold',count:420},desc:'고급 요리를 납품해 420G를 얻는다.'},
  herbTonic:{name:'고급 회복약',profession:'alchemy',req:1,cost:90,mats:{greenHerb:3,slimeGel:2},result:{kind:'potion',count:4},desc:'회복 물약 4개를 만든다.'},
  reforgeCatalyst:{name:'재련 촉매',profession:'alchemy',req:8,cost:320,mats:{frostHerb:2,fireHerb:2,abyssShard:1},result:{kind:'material',id:'reforgeStone',count:2},desc:'재련석 2개를 만든다.'},
  steelIngot:{name:'강철 주괴',profession:'smithing',req:1,cost:80,mats:{ironOre:4},result:{kind:'material',id:'steelIngot',count:1},desc:'장비 제작용 강철 주괴를 만든다.'},
  artisanWeapon:{name:'생활 장인의 무기',profession:'smithing',req:8,cost:850,mats:{steelIngot:3,silverOre:3,ancientWood:2},result:{kind:'equipment',slot:'weapon',rarity:'rare'},desc:'현재 직업용 희귀 무기를 제작한다.'},
  masterWeapon:{name:'미스릴 명인의 무기',profession:'smithing',req:15,cost:2200,mats:{mithrilOre:4,steelIngot:4,fireHerb:2,reforgeStone:1},result:{kind:'equipment',slot:'weapon',rarity:'epic'},desc:'현재 직업용 영웅 무기를 제작한다.'}
};
const CRAFT_RECIPES={
  hunterWeapon:{name:'정교한 직업 무기',slot:'weapon',rarity:'rare',minLevel:4,cost:450,mats:{beastFang:6,goblinScrap:5}},
  guardianArmor:{name:'심연 수호 갑옷',slot:'armor',rarity:'epic',minLevel:8,cost:1100,mats:{abyssShard:6,orcCore:5,reforgeStone:1}},
  infernoWeapon:{name:'홍염 직업 무기',slot:'weapon',rarity:'epic',minLevel:10,cost:1500,mats:{flameCore:6,orcCore:4,reforgeStone:1}},
  fateRing:{name:'운명의 전설 반지',slot:'ring',rarity:'legendary',minLevel:12,cost:3200,mats:{dragonScale:7,abyssShard:8,reforgeStone:3}}
};
const AFFIX_TYPES={atk:{name:'강력',stat:'atk'},hp:{name:'생명',stat:'hp'},def:{name:'수호',stat:'def'},speed:{name:'질풍',stat:'speed'},crit:{name:'정밀',stat:'crit'},skill:{name:'숙련',stat:'skill'}};

const SKILL_TREES = {
  warrior:[
    {id:'fury',name:'전장의 분노',max:5,desc:'공격력 +5% / 랭크'},
    {id:'fortress',name:'철벽의 육체',max:5,desc:'HP +18, 방어 +2 / 랭크'},
    {id:'cyclone',name:'폭풍 검술',max:5,desc:'전용 스킬 피해 +12%, 쿨감 +4% / 랭크'}
  ],
  archer:[
    {id:'eagle',name:'매의 눈',max:5,desc:'치명타 +2.5% / 랭크'},
    {id:'hunter',name:'사냥의 감각',max:5,desc:'공격력 +5% / 랭크'},
    {id:'rain',name:'화살 폭풍',max:5,desc:'전용 스킬 피해 +12% / 랭크'}
  ],
  mage:[
    {id:'arcane',name:'비전 집중',max:5,desc:'공격력 +6% / 랭크'},
    {id:'barrier',name:'마력 장벽',max:5,desc:'HP +12, 방어 +3 / 랭크'},
    {id:'inferno',name:'대폭발',max:5,desc:'전용 스킬 피해 +15%, 쿨감 +3% / 랭크'}
  ],
  rogue:[
    {id:'fatal',name:'치명적 감각',max:5,desc:'치명타 +3% / 랭크'},
    {id:'shadow',name:'그림자 걸음',max:5,desc:'이동속도 +7 / 랭크'},
    {id:'execution',name:'처형',max:5,desc:'전용 스킬 피해 +15% / 랭크'}
  ],
  cleric:[
    {id:'faith',name:'신앙의 빛',max:5,desc:'공격력 +5%, HP +8 / 랭크'},
    {id:'grace',name:'은총의 장막',max:5,desc:'HP +16, 방어 +2 / 랭크'},
    {id:'hymn',name:'전투 찬가',max:5,desc:'전용 스킬 피해 +12%, 쿨감 +3% / 랭크'}
  ],
  spear:[
    {id:'reach',name:'창끝의 감각',max:5,desc:'공격력 +5%, 치명타 +1% / 랭크'},
    {id:'footwork',name:'용보',max:5,desc:'이동속도 +6 / 랭크'},
    {id:'impale',name:'관통의 극의',max:5,desc:'전용 스킬 피해 +13%, 쿨감 +2% / 랭크'}
  ]
};

const MONSTER_DEFS = {
  slime:{name:'초원 슬라임',level:1,hp:72,attack:10,speed:67,xp:26,gold:12,radius:20},
  meadowGuardian:{name:'초원의 타락한 수호자',level:3,hp:520,attack:18,speed:62,xp:220,gold:120,radius:34,boss:true},
  wolf:{name:'회색 늑대',level:2,hp:112,attack:15,speed:105,xp:42,gold:20,radius:22},
  goblin:{name:'고블린 정찰병',level:4,hp:165,attack:21,speed:92,xp:66,gold:32,radius:22},
  orc:{name:'붉은 오크',level:6,hp:270,attack:30,speed:80,xp:105,gold:52,radius:26},
  golem:{name:'고대 골렘',level:9,hp:780,attack:43,speed:55,xp:330,gold:180,radius:38,boss:true},
  sprout:{name:'고대 수풀정령',level:4,hp:150,attack:20,speed:72,xp:60,gold:28,radius:22},
  forestWarden:{name:'숲의 수호자 에르다',level:7,hp:1100,attack:38,speed:64,xp:0,gold:0,radius:43,boss:true},
  skeleton:{name:'해골 병사',level:6,hp:205,attack:25,speed:78,xp:78,gold:38,radius:22},
  cultist:{name:'심연의 주술사',level:8,hp:260,attack:33,speed:70,xp:112,gold:52,radius:23},
  dungeonGuardian:{name:'심연의 수문장',level:11,hp:1750,attack:51,speed:62,xp:0,gold:0,radius:46,boss:true},
  emberling:{name:'화염 광부',level:10,hp:330,attack:38,speed:74,xp:135,gold:68,radius:24},
  magmaTitan:{name:'마그마 타이탄',level:14,hp:2700,attack:62,speed:54,xp:0,gold:0,radius:52,boss:true},
  raidDragon:{name:'홍염룡 이그니스',level:18,hp:9000,attack:72,speed:58,xp:0,gold:0,radius:62,boss:true},
  iceWolf:{name:'설원 서리늑대',level:9,hp:360,attack:36,speed:112,xp:145,gold:70,radius:24},
  iceGolem:{name:'빙결 골렘',level:12,hp:690,attack:48,speed:58,xp:245,gold:120,radius:33},
  scorpion:{name:'황금 전갈',level:11,hp:430,attack:41,speed:90,xp:180,gold:88,radius:25},
  desertRaider:{name:'사막 약탈자',level:14,hp:610,attack:52,speed:96,xp:250,gold:135,radius:27},
  ruinSentinel:{name:'폐허 감시자',level:15,hp:760,attack:57,speed:68,xp:315,gold:165,radius:31},
  lavaBeast:{name:'용암 야수',level:18,hp:980,attack:67,speed:82,xp:410,gold:220,radius:34},
  frostMammoth:{name:'설원의 군주 프로스트혼',level:14,hp:4200,attack:62,speed:52,xp:1100,gold:650,radius:56,boss:true},
  sandWyrm:{name:'사막왕 크사르',level:17,hp:5600,attack:73,speed:66,xp:1450,gold:850,radius:60,boss:true},
  ruinColossus:{name:'잊힌 거신 아르곤',level:20,hp:7200,attack:84,speed:48,xp:1900,gold:1100,radius:64,boss:true},
  volcanoWyrm:{name:'화산룡 벨카노스',level:22,hp:8800,attack:94,speed:61,xp:2400,gold:1450,radius:68,boss:true},
  guildHydra:{name:'길드 수호수 히드라',level:20,hp:13500,attack:88,speed:54,xp:0,gold:0,radius:70,boss:true},
  celestialTitan:{name:'천공의 심판자 아스트라',level:99,hp:28000,attack:118,speed:62,xp:0,gold:0,radius:76,boss:true}
};

const DUNGEON_DEFS = {
  forest:{name:'고대 숲의 폐허',minLevel:3,theme:'dungeonForest',width:1800,height:1100,boss:'forestWarden',rewardGold:380,rewardXp:420,rewardLevel:7,rarityBoost:.28,desc:'수풀정령과 늑대가 지키는 초급 던전'},
  abyss:{name:'심연의 묘지',minLevel:6,theme:'dungeon',width:1900,height:1150,boss:'dungeonGuardian',rewardGold:720,rewardXp:760,rewardLevel:11,rarityBoost:.46,desc:'해골과 주술사가 가득한 중급 던전'},
  ember:{name:'홍염 광산',minLevel:10,theme:'dungeonEmber',width:2000,height:1200,boss:'magmaTitan',rewardGold:1150,rewardXp:1200,rewardLevel:14,rarityBoost:.62,desc:'마그마 타이탄이 잠든 고급 던전'}
};

const RARITIES = {
  common:{name:'일반',color:'#c9d1d0',mult:1,sell:1},
  rare:{name:'희귀',color:'#67a8ff',mult:1.35,sell:1.6},
  epic:{name:'영웅',color:'#c07cff',mult:1.82,sell:2.5},
  legendary:{name:'전설',color:'#ffb84d',mult:2.55,sell:4.2}
};
const RARITY_ORDER={common:0,rare:1,epic:2,legendary:3};
const PET_DEFS={
  sproutSpirit:{name:'새싹 정령',rarity:'common',lootRadius:120,attackMul:.10,hpPct:.03,atkPct:0,def:0,crit:0,desc:'초보 모험가를 따라다니며 주변 아이템을 주워준다.'},
  moonFox:{name:'달빛 여우',rarity:'rare',lootRadius:160,attackMul:.13,hpPct:0,atkPct:.03,def:0,crit:.025,desc:'날렵한 여우. 치명타와 자동 줍기 범위가 증가한다.'},
  stonePup:{name:'꼬마 골렘',rarity:'epic',lootRadius:190,attackMul:.16,hpPct:.06,atkPct:0,def:7,crit:0,desc:'단단한 수호형 펫. 방어와 최대 체력을 높인다.'},
  emberWhelp:{name:'홍염 새끼용',rarity:'legendary',lootRadius:240,attackMul:.22,hpPct:.04,atkPct:.08,def:4,crit:.035,desc:'희귀한 전설 펫. 공격 보조와 자동 줍기에 특화되어 있다.'}
};
const PET_XP_RARITY={common:1,rare:1.12,epic:1.28,legendary:1.48};
const MOUNT_DEFS={
  brownHorse:{name:'갈색 군마',rarity:'common',speed:1.35,cost:1500,desc:'마을 마구간에서 구입하는 기본 탈것.'},
  direWolf:{name:'설원 다이어울프',rarity:'rare',speed:1.50,cost:0,desc:'필드 보스가 낮은 확률로 남기는 희귀 탈것.'},
  skyGriffin:{name:'창공 그리핀',rarity:'epic',speed:1.68,cost:0,desc:'상위 던전과 거대 필드 보스에서 얻을 수 있다.'},
  emberDrake:{name:'홍염 드레이크',rarity:'legendary',speed:1.90,cost:0,desc:'홍염룡 이그니스가 매우 낮은 확률로 남기는 전설 탈것.'}
};
function sanitizePet(row){if(!row||!PET_DEFS[row.type])return null;return{id:String(row.id||randomId('pet')).slice(0,80),type:row.type,name:cleanText(row.name,18)||PET_DEFS[row.type].name,level:Math.max(1,Math.min(30,Math.floor(Number(row.level)||1))),xp:Math.max(0,Math.floor(Number(row.xp)||0))};}
function petXpNeeded(level){return Math.round(70+level*38+Math.pow(level,1.25)*8);}
function activePet(p){return (p.pets||[]).find(x=>x.id===p.activePetId)||null;}
function petDefFor(p){const pet=activePet(p);return pet?PET_DEFS[pet.type]:null;}
function petBonuses(p){const pet=activePet(p),d=pet&&PET_DEFS[pet.type];if(!pet||!d)return{hpPct:0,atkPct:0,def:0,crit:0};const lv=1+(pet.level-1)*.025;return{hpPct:d.hpPct*lv,atkPct:d.atkPct*lv,def:Math.round(d.def*lv),crit:d.crit*lv};}
function awardPetXp(p,amount){const pet=activePet(p);if(!pet||pet.level>=30)return;pet.xp+=Math.max(1,Math.round(amount*(PET_XP_RARITY[PET_DEFS[pet.type].rarity]||1)));let up=false;while(pet.level<30&&pet.xp>=petXpNeeded(pet.level)){pet.xp-=petXpNeeded(pet.level);pet.level++;up=true;}if(up){refreshStats(p,false);io.to(p.id).emit('systemMessage',`${pet.name} 펫 Lv.${pet.level} 달성!`);if(pet.level>=5)progressQuest(p,'petLevel');}savePlayer(p);}
function unlockPet(p,type){if(!PET_DEFS[type])return false;if((p.pets||[]).some(x=>x.type===type))return false;const pet={id:randomId('pet'),type,name:PET_DEFS[type].name,level:1,xp:0};p.pets.push(pet);if(!p.activePetId)p.activePetId=pet.id;refreshStats(p,false);io.to(p.id).emit('systemMessage',`${PET_DEFS[type].rarity==='legendary'?'전설 ':''}펫 획득: ${pet.name}`);return true;}
function unlockMount(p,id){if(!MOUNT_DEFS[id])return false;p.mounts=p.mounts||[];if(p.mounts.includes(id))return false;p.mounts.push(id);if(!p.activeMountId)p.activeMountId=id;io.to(p.id).emit('systemMessage',`탈것 획득: ${MOUNT_DEFS[id].name}`);progressQuest(p,'collectMount');return true;}
function tryCompanionReward(p,sourceType){let changed=false;if(['frostMammoth','sandWyrm','ruinColossus','volcanoWyrm'].includes(sourceType)&&Math.random()<.055)changed=unlockMount(p,Math.random()<.72?'direWolf':'skyGriffin')||changed;if(['forestWarden','dungeonGuardian','magmaTitan'].includes(sourceType)&&Math.random()<.045)changed=unlockMount(p,'skyGriffin')||changed;if(sourceType==='raidDragon'&&Math.random()<.04)changed=unlockMount(p,'emberDrake')||changed;if(['golem','iceGolem','ruinColossus'].includes(sourceType)&&Math.random()<.05)changed=unlockPet(p,'stonePup')||changed;if(['wolf','iceWolf','frostMammoth'].includes(sourceType)&&Math.random()<.028)changed=unlockPet(p,'moonFox')||changed;if(sourceType==='raidDragon'&&Math.random()<.07)changed=unlockPet(p,'emberWhelp')||changed;if(changed)savePlayer(p);}
const SLOT_NAMES={weapon:'무기',armor:'갑옷',boots:'신발',ring:'반지'};
const WEAPON_NAMES={warrior:['철제 장검','용병 대검','기사단 검','태양의 대검'],archer:['사냥꾼 활','장궁','바람의 활','별빛 장궁'],mage:['수정 지팡이','비전 지팡이','현자의 지팡이','별무리 스태프'],rogue:['강철 단검','쌍날 단검','그림자 칼날','월식 단검'],cleric:['순례자의 성구','빛의 홀','성역의 지팡이','창세의 성유물'],spear:['훈련용 장창','청강 장창','용아창','천공의 신창']};
const ARMOR_NAMES=['여행자의 갑옷','강철 흉갑','수호자 갑옷','고대 수호복'];
const BOOT_NAMES=['가죽 장화','바람 장화','그림자 장화','별빛 신발'];
const RING_NAMES=['청동 반지','사파이어 반지','마력 반지','운명의 반지'];

const SET_DEFS={
  gale:{name:'질풍 세트',color:'#68b9ff',bonuses:{2:'이동속도 +12 / 치명타 +3%',4:'공격력 +12%'},stats2:{speed:12,crit:.03},stats4:{atkPct:.12}},
  abyss:{name:'심연 세트',color:'#c07cff',bonuses:{2:'공격력 +15 / 최대 HP +80',4:'스킬 피해 +20%'},stats2:{atk:15,hp:80},stats4:{skillMul:.20}},
  dragon:{name:'홍염룡 세트',color:'#ff8d52',bonuses:{2:'공격력 +25 / HP +120',3:'방어 +12 / 치명타 +6%',4:'공격력 +20% / 스킬 피해 +30%'},stats2:{atk:25,hp:120},stats3:{def:12,crit:.06},stats4:{atkPct:.20,skillMul:.30}}
};

const FIRST_HOUR_STEPS=[
  {id:'elder',title:'1. 모험의 시작',event:'talkNpc',goal:1,text:'장로 아리아에게 다가가 G로 대화하세요.',hint:'G · 장로 아리아',target:{x:680,y:460},reward:'40 EXP · 100G'},
  {id:'move',title:'2. 첫 발걸음',event:'move',goal:320,text:'마을 밖 초원으로 이동하며 조작에 익숙해지세요.',hint:'WASD / 방향키',target:{x:1130,y:900},reward:'50 EXP · 회복 물약 2개'},
  {id:'slimes',title:'3. 첫 전투',event:'kill',targetType:'slime',goal:5,text:'초원 슬라임 5마리를 처치하세요.',hint:'Space 기본 공격 · E 스킬',target:{x:1320,y:1080},reward:'100 EXP · 직업용 훈련 무기'},
  {id:'equip',title:'4. 장비 착용',event:'equip',goal:1,text:'I를 열어 방금 받은 무기를 착용하세요.',hint:'I · 인벤토리',target:null,reward:'50 EXP · 스킬 포인트 1'},
  {id:'skill',title:'5. 첫 스킬 성장',event:'skillSpend',goal:1,text:'K를 열어 패시브 스킬에 포인트를 1회 투자하세요.',hint:'K · 스킬트리',target:null,reward:'50 EXP · 150G'},
  {id:'boss',title:'6. 초원의 위협',event:'kill',targetType:'meadowGuardian',goal:1,text:'초원의 타락한 수호자를 처치하세요.',hint:'보스 공격을 피하며 전투',target:{x:1710,y:1450},reward:'240 EXP · 희귀 방어구'},
  {id:'shop',title:'7. 모험 준비',event:'buy',goal:1,text:'마을로 돌아가 상인 리오에게 물약이나 장비를 구매하세요.',hint:'F · 상인 리오',target:{x:570,y:670},reward:'회복 물약 3개 · 200G'},
  {id:'dungeonEnter',title:'8. 첫 던전',event:'dungeonEnter',targetType:'forest',goal:1,text:'던전 관리인 세라를 통해 고대 숲의 폐허 일반 난이도에 입장하세요.',hint:'P · 고대 숲의 폐허',target:{x:970,y:760},reward:'던전 준비 보급품'},
  {id:'dungeonClear',title:'9. 모험가의 증명',event:'dungeonType',targetType:'forest',goal:1,text:'숲의 수호자 에르다를 쓰러뜨리고 첫 던전을 완료하세요.',hint:'던전 보스 처치',target:null,reward:'희귀 장비 · 800G · 스킬 포인트 2'}
];
const FIRST_HOUR_REWARDS={
  elder:{xp:40,gold:100},move:{xp:50,potions:2},slimes:{xp:100,starterWeapon:true},equip:{xp:50,skill:1},skill:{xp:50,gold:150},boss:{xp:240,rareArmor:true},shop:{potions:3,gold:200},dungeonEnter:{potions:2},dungeonClear:{gold:800,skill:2,rareReward:true,storyFinale:true}
};
function firstHourStep(p){return FIRST_HOUR_STEPS[p.tutorialStage]||null;}
function firstHourView(p){const step=firstHourStep(p);return step?{stage:p.tutorialStage,total:FIRST_HOUR_STEPS.length,title:step.title,text:step.text,hint:step.hint,progress:p.tutorialProgress||0,goal:step.goal,target:step.target,reward:step.reward,done:false}:{stage:FIRST_HOUR_STEPS.length,total:FIRST_HOUR_STEPS.length,title:'첫 모험 완료',text:'이제 메인 퀘스트, 파티, 생활, 던전과 월드를 자유롭게 즐기세요.',hint:'메인 퀘스트를 따라 다음 지역으로 진행',progress:1,goal:1,target:null,reward:'완료',done:true};}
function grantFirstHourReward(p,step){const r=FIRST_HOUR_REWARDS[step.id]||{};if(r.gold)p.gold+=r.gold;if(r.potions)p.potions=Math.min(99,p.potions+r.potions);if(r.skill)p.skillPoints+=r.skill;if(r.starterWeapon&&p.inventory.length<MAX_INVENTORY){const it=generateEquipment(Math.max(1,p.level),'common',p.classId,'weapon');it.name='훈련용 '+it.name;p.inventory.push(it);}if(r.rareArmor&&p.inventory.length<MAX_INVENTORY){const it=generateEquipment(Math.max(3,p.level),'rare',p.classId,'armor');it.name='수호자의 '+it.name;p.inventory.push(it);}if(r.rareReward&&p.inventory.length<MAX_INVENTORY){const it=generateEquipment(Math.max(5,p.level),'rare',p.classId);it.name='첫 원정의 '+it.name;p.inventory.push(it);}if(r.storyFinale){p.storyFlags=p.storyFlags||{};p.storyFlags.firstRegionComplete=true;p.titles=p.titles||new Set();p.titles.add('forestProven');p.cosmeticsUnlocked=p.cosmeticsUnlocked||new Set();p.cosmeticsUnlocked.add('forestRanger');io.to(p.id).emit('storyFinale',{title:'첫 장의 끝 · 고대 수림의 부름',scenes:[`${p.name}, 너는 초원의 위협을 넘어 고대 숲의 폐허까지 정화했다.`,`에르다가 남긴 빛의 파편은 북쪽 고대 수림을 가리킨다. 그곳에서 더 큰 균열이 열리고 있다.`,`칭호 [수림의 증명자]와 코스튬 [고대 수림 추적복]이 해금되었습니다.`]});}if(r.xp)awardXp(p,r.xp);}
function progressFirstHour(p,event,data={}){const step=firstHourStep(p);if(!step||step.event!==event)return false;if(step.targetType&&step.targetType!==(data.target||data.type))return false;if(event==='move'){p.tutorialProgress=Math.min(step.goal,(p.tutorialProgress||0)+Math.max(0,Number(data.distance)||0));}else p.tutorialProgress=(p.tutorialProgress||0)+1;if(p.tutorialProgress<step.goal)return true;grantFirstHourReward(p,step);p.tutorialStage++;p.tutorialProgress=0;p.tutorialLastX=p.x;p.tutorialLastY=p.y;const next=firstHourStep(p);io.to(p.id).emit('firstHourStepComplete',{completed:step.title,next:next?.title||'첫 모험 완료',reward:step.reward});io.to(p.id).emit('questPresentation',{kind:'complete',title:step.title,reward:step.reward});if(next)io.to(p.id).emit('questPresentation',{kind:'accept',title:next.title,text:next.text,hint:next.hint});io.to(p.id).emit('systemMessage',`초보 여정 완료: ${step.title}${next?` → ${next.title}`:' · 첫 모험을 모두 마쳤습니다!'}`);savePlayer(p);return true;}

const QUESTS=[
  {title:'초원의 첫걸음',event:'kill',target:'slime',goal:5,rewardGold:120,rewardStat:1,rewardSkill:0,text:'초원 슬라임 5마리 처치'},
  {title:'장비의 힘',event:'equip',goal:1,rewardGold:150,rewardStat:1,rewardSkill:1,text:'장비 아이템 1개 착용'},
  {title:'마을의 상인',event:'buy',goal:1,rewardGold:180,rewardStat:0,rewardSkill:1,text:'NPC 상점에서 아이템 구매'},
  {title:'함께하는 모험',event:'party',goal:1,rewardGold:220,rewardStat:1,rewardSkill:1,text:'파티 생성 또는 가입'},
  {title:'늑대 소탕',event:'kill',target:'wolf',goal:5,rewardGold:260,rewardStat:1,rewardSkill:0,text:'회색 늑대 5마리 처치'},
  {title:'첫 번째 던전',event:'dungeonClear',goal:1,rewardGold:500,rewardStat:2,rewardSkill:2,text:'아무 던전 1회 클리어'},
  {title:'고블린 추적',event:'kill',target:'goblin',goal:5,rewardGold:430,rewardStat:1,rewardSkill:1,text:'고블린 정찰병 5마리 처치'},
  {title:'희귀한 발견',event:'equipRarity',rarity:'rare',goal:1,rewardGold:550,rewardStat:2,rewardSkill:1,text:'희귀 이상 장비 착용'},
  {title:'오크 전선',event:'kill',target:'orc',goal:4,rewardGold:700,rewardStat:2,rewardSkill:1,text:'붉은 오크 4마리 처치'},
  {title:'숙련된 모험가',event:'skillSpend',goal:3,rewardGold:800,rewardStat:1,rewardSkill:2,text:'스킬 포인트 3회 투자'},
  {title:'레이드의 증명',event:'raidClear',goal:1,rewardGold:1600,rewardStat:3,rewardSkill:3,text:'홍염룡 레이드 클리어 기여'},
  {title:'전설을 장착한 자',event:'equipRarity',rarity:'legendary',goal:1,rewardGold:2500,rewardStat:4,rewardSkill:4,text:'전설 장비 1개 착용'},
  {title:'장로의 부름',event:'talkNpc',goal:1,rewardGold:350,rewardStat:1,rewardSkill:1,text:'마을 장로 아리아와 대화'},
  {title:'강화의 시작',event:'enhance',goal:1,rewardGold:450,rewardStat:1,rewardSkill:1,text:'대장간에서 장비를 1회 강화'},
  {title:'모험가의 창고',event:'warehouse',goal:1,rewardGold:400,rewardStat:0,rewardSkill:1,text:'창고에 장비 1개 보관'},
  {title:'서로 돕는 길',event:'trade',goal:1,rewardGold:650,rewardStat:1,rewardSkill:1,text:'다른 플레이어와 거래 완료'},
  {title:'세트의 힘',event:'setEquip',goal:2,rewardGold:900,rewardStat:2,rewardSkill:2,text:'같은 세트 장비 2부위 착용'},
  {title:'숲의 수호자',event:'dungeonType',target:'forest',goal:1,rewardGold:900,rewardStat:1,rewardSkill:2,text:'고대 숲의 폐허 클리어'},
  {title:'심연의 문',event:'dungeonType',target:'abyss',goal:1,rewardGold:1400,rewardStat:2,rewardSkill:2,text:'심연의 묘지 클리어'},
  {title:'홍염의 심장',event:'dungeonType',target:'ember',goal:1,rewardGold:2200,rewardStat:3,rewardSkill:3,text:'홍염 광산 클리어'},
  {title:'새로운 길',event:'advanceClass',goal:1,rewardGold:1200,rewardStat:2,rewardSkill:3,text:'Lv.10 달성 후 2차 전직 완료'},
  {title:'나만의 전투 방식',event:'equipActiveSkill',goal:1,rewardGold:650,rewardStat:1,rewardSkill:2,text:'액티브 스킬 슬롯을 한 번 변경'},
  {title:'상태이상 전문가',event:'statusApply',goal:5,rewardGold:900,rewardStat:1,rewardSkill:2,text:'적에게 상태이상 5회 부여'},
  {title:'제작의 길',event:'craft',goal:1,rewardGold:1000,rewardStat:1,rewardSkill:2,text:'대장간에서 장비 1회 제작'},
  {title:'운명을 재련하다',event:'reforge',goal:1,rewardGold:1200,rewardStat:2,rewardSkill:2,text:'장비 랜덤 옵션 1회 재련'},
  {title:'악몽 정복',event:'dungeonDifficulty',target:'nightmare',goal:1,rewardGold:3500,rewardStat:4,rewardSkill:4,text:'악몽 난이도 던전 1회 클리어'},
  {title:'시장의 첫걸음',event:'auctionList',goal:1,rewardGold:700,rewardStat:0,rewardSkill:1,text:'경매장에 장비 1개 등록'},
  {title:'현명한 소비',event:'auctionBuy',goal:1,rewardGold:900,rewardStat:1,rewardSkill:1,text:'경매장에서 장비 1개 구매'},
  {title:'편지가 도착했습니다',event:'mailClaim',goal:1,rewardGold:500,rewardStat:0,rewardSkill:1,text:'우편 첨부 보상 1회 수령'},
  {title:'평화로운 하루',event:'lifeGather',goal:5,rewardGold:450,rewardStat:0,rewardSkill:1,text:'생활 자원 5회 채집'},
  {title:'손끝의 기술',event:'lifeCraft',goal:2,rewardGold:650,rewardStat:1,rewardSkill:1,text:'생활 제작 2회 완료'},
  {title:'장인의 첫걸음',event:'lifeLevel',goal:1,rewardGold:900,rewardStat:1,rewardSkill:2,text:'아무 생활 스킬 Lv.5 달성'},
  {title:'재료 상인',event:'materialAuctionList',goal:1,rewardGold:700,rewardStat:0,rewardSkill:1,text:'생활 재료를 경매장에 등록'},
  {title:'생활의 달인',event:'lifeLevel10',goal:1,rewardGold:1800,rewardStat:2,rewardSkill:2,text:'아무 생활 스킬 Lv.10 달성'},
  {title:'작은 동료',event:'petSummon',goal:1,rewardGold:600,rewardStat:1,rewardSkill:1,text:'펫을 소환해 함께 모험하기'},
  {title:'함께 성장하다',event:'petLevel',goal:1,rewardGold:950,rewardStat:1,rewardSkill:2,text:'활성 펫 Lv.5 달성'},
  {title:'바람을 타는 자',event:'mountRide',goal:1,rewardGold:800,rewardStat:1,rewardSkill:1,text:'탈것에 탑승해 필드를 달리기'},
  {title:'희귀한 안장',event:'collectMount',goal:1,rewardGold:1400,rewardStat:2,rewardSkill:2,text:'새로운 탈것 획득'}
];

const STORY_LINES=[
  ['어서 오너라, 젊은 모험가여. 초원부터 천천히 힘을 길러 보거라.'],
  ['장비는 모험가의 두 번째 생명이다. 좋은 장비를 발견하면 꼭 착용해 보거라.'],
  ['마을 상인 리오는 먼 지역의 장비도 들여오지. 자주 확인해 보아라.'],
  ['혼자보다 함께가 강하다. 파티를 맺으면 던전 공략이 훨씬 수월해진다.'],
  ['서쪽 숲에서 늑대들이 내려오고 있다. 주민들이 불안해하는구나.'],
  ['세라가 관리하는 던전은 위험하지만 보상도 크다. 준비를 단단히 하거라.'],
  ['고블린들이 오래된 유물을 노리고 있다. 놈들의 움직임을 막아야 한다.'],
  ['희귀 장비부터는 마력이 깃든다. 색만 다른 것이 아니라 힘도 크게 달라진다.'],
  ['오크 전선이 무너진다면 마을까지 위험해질 것이다.'],
  ['스킬은 직업의 진짜 힘이다. 네 전투 방식에 맞게 투자하거라.'],
  ['이그니스가 깨어났다. 여러 모험가와 힘을 합쳐야 한다.'],
  ['전설 장비는 그 자체로 하나의 이야기가 된다.'],
  ['마을도 커졌고 해야 할 일도 늘었구나. 내가 앞으로의 여정을 안내해 주마.'],
  ['브람의 대장간에서 장비를 강화해 보거라. 실패해도 장비가 사라지지는 않는다.'],
  ['미나의 창고는 계정 캐릭터의 소중한 장비를 보관하기에 안전하다.'],
  ['믿을 수 있는 모험가와 거래해 보거라. 거래는 둘 다 확인해야 완료된다.'],
  ['같은 세트 장비를 모으면 숨겨진 힘이 깨어난다.'],
  ['고대 숲의 폐허에서 첫 번째 수호자를 쓰러뜨려라.'],
  ['심연의 묘지는 더 위험하다. 파티를 꾸리는 것을 권한다.'],
  ['마지막은 홍염 광산이다. 마그마 타이탄을 넘어설 수 있다면 진짜 영웅이다.'],
  ['이제 네 힘은 한 갈래 길을 넘어섰다. Lv.10이라면 2차 전직을 선택할 때다.'],
  ['배운 기술을 모두 쓰는 것보다 네 빌드에 맞는 네 가지 기술을 고르는 것이 중요하다.'],
  ['출혈, 화상, 독, 빙결, 기절. 상태이상을 이해하면 보스전이 훨씬 쉬워질 것이다.'],
  ['브람은 몬스터 재료로 특별한 장비를 만들 수 있다고 하더구나.'],
  ['같은 장비라도 랜덤 옵션에 따라 가치가 달라진다. 재련석으로 운명을 바꿔 보거라.'],
  ['악몽 난이도는 진짜 강자만을 위한 길이다. 파티와 빌드를 완성한 뒤 도전하거라.'],
  ['좋은 장비는 네 가방에서 잠들게 두지 마라. 경매인 벨라가 다른 모험가와 이어 줄 것이다.'],
  ['경매장의 시세를 읽는 것도 모험가의 실력이다. 필요한 장비를 합리적인 값에 구해 보거라.'],
  ['우편관 로웬은 멀리 떨어진 모험가의 물건과 골드도 안전하게 전달해 준다.'],
  ['모험은 꼭 혼자 할 필요가 없다. 작은 동료에게도 이름을 불러 주고 함께 길을 걸어 보거라.'],
  ['펫도 전투를 경험하면 성장한다. 오래 함께한 동료는 더 든든한 힘이 되어 준다.'],
  ['마을 동쪽의 루카에게 가 보거라. 넓어진 대륙을 걸어서만 여행할 필요는 없단다.'],
  ['희귀한 탈것은 강대한 괴수를 쓰러뜨린 모험가에게만 모습을 드러낸다고 한다.']
];

const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.wav':'audio/wav'};
const server=http.createServer((req,res)=>{
  let reqPath=decodeURIComponent(req.url.split('?')[0]); if(reqPath==='/')reqPath='/index.html';
  if(reqPath==='/api/status'){
    const body=JSON.stringify({ok:true,service:'Aether Online',version:SERVICE_VERSION,uptime:Math.floor(process.uptime()),servers:serverListView(),database:'sqlite'});
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body);return;
  }
  const safePath=path.normalize(reqPath).replace(/^([.][.][/\\])+/,''),filePath=path.join(PUBLIC_DIR,safePath);
  if(!filePath.startsWith(PUBLIC_DIR)){res.writeHead(403);res.end('Forbidden');return;}
  fs.readFile(filePath,(err,data)=>{if(err){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff'});res.end('Not found');return;}res.writeHead(200,{'Content-Type':MIME[path.extname(filePath)]||'application/octet-stream','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'"});res.end(data);});
});

const io=new Server(server,{cors:{origin:'*'},pingInterval:10000,pingTimeout:5000,maxHttpBufferSize:64*1024});
const worlds=new Map();
const activeCharacterSockets=new Map();
const authIpAttempts=new Map();
let legacySaves={}; try{legacySaves=JSON.parse(fs.readFileSync(SAVE_FILE,'utf8'));}catch{legacySaves={};}
let saves=serviceDb.allCharacterSaves();
let saveTimer=null;
function flushSavesNow(){clearTimeout(saveTimer);saveTimer=null;for(const[cid,data]of Object.entries(saves)){try{serviceDb.saveCharacter(cid,data,{name:data?.name,classId:data?.classId,serverId:data?.lastServerId||'LUNA-1',level:data?.level||1});}catch(e){console.error('db save failed:',cid,e.message);}}}
function queueSave(){clearTimeout(saveTimer);saveTimer=setTimeout(flushSavesNow,180);}
function shardById(id){return SHARDS.find(s=>s.id===String(id||''))||null;}
function serverListView(){return SHARDS.map(sh=>{const w=worlds.get(sh.id),online=w?.players?.size||0;return{...sh,online,status:online>=sh.maxPlayers?'full':online>=Math.floor(sh.maxPlayers*.72)?'busy':'good'};});}
function characterSummary(ch){const v=ch?.save||{};return{id:ch.id,slot:ch.slot,name:ch.name,classId:ch.classId,advancedClass:v.advancedClass||null,level:Number(v.level)||ch.level||1,masteryLevel:Number(v.masteryLevel)||0,gold:Number(v.gold)||0,serverId:ch.serverId,lastSeen:ch.lastSeen,equippedTitle:v.equippedTitle||'rookie'};}
function accountPayload(accountId){return serviceDb.listCharacters(accountId).map(characterSummary);}
function bindAuth(socket,session){socket.data.accountId=session.account.id;socket.data.accountName=session.account.username;socket.data.sessionExpiresAt=session.expiresAt;return session.account;}
function maybeImportLegacy(accountId,legacyId){
  const cid=cleanClientId(legacyId);if(!cid||!legacySaves[cid]||serviceDb.getCharacter(cid))return null;
  const old=legacySaves[cid],serverId=shardById(old?.lastServerId)?.id||'LUNA-1',name=cleanText(old?.name,12)||`복귀용사${String(Date.now()).slice(-4)}`,classId=CLASS_DEFS[old?.classId]?old.classId:'warrior';
  const result=serviceDb.createCharacter({accountId,name,classId,serverId,save:{...old,name,classId,lastServerId:serverId},id:cid,maxSlots:CHARACTER_SLOTS});
  if(result.ok){saves[cid]=result.character.save;return result.character;}return null;
}
function validateAuthToken(socket,token){const session=serviceDb.validateSession(token);if(!session)return null;bindAuth(socket,session);return session;}
function authOk(socket,token,account,imported=false){socket.emit('authOk',{token,expiresAt:socket.data.sessionExpiresAt,account,characters:accountPayload(account.id),servers:serverListView(),imported,version:SERVICE_VERSION});}
function securityStrike(socket,reason){socket.data.securityStrikes=(socket.data.securityStrikes||0)+1;socket.emit('securityNotice',reason);if(socket.data.securityStrikes>=5)socket.disconnect(true);}
function allowPacket(socket,key,limit,windowMs){socket.data.rate=socket.data.rate||new Map();const now=Date.now(),r=socket.data.rate.get(key)||{start:now,count:0};if(now-r.start>=windowMs){r.start=now;r.count=0;}r.count++;socket.data.rate.set(key,r);return r.count<=limit;}
function allowAuthIp(socket){const ip=String(socket.handshake?.address||socket.conn?.remoteAddress||'local'),now=Date.now(),r=authIpAttempts.get(ip)||{start:now,count:0};if(now-r.start>300000){r.start=now;r.count=0;}r.count++;authIpAttempts.set(ip,r);return r.count<=30;}
let guilds=serviceDb.getState('guilds',null);if(!guilds){try{guilds=JSON.parse(fs.readFileSync(GUILDS_FILE,'utf8'));serviceDb.setState('guilds',guilds);}catch{guilds={};}}
let market=serviceDb.getState('market',null)||{listings:[],history:[],materialListings:[],materialHistory:[],stats:{fees:0,taxes:0,volume:0,sales:0,postage:0}};
if(!market||typeof market!=='object')market={listings:[],history:[],materialListings:[],materialHistory:[],stats:{fees:0,taxes:0,volume:0,sales:0,postage:0}};
market.listings=Array.isArray(market.listings)?market.listings:[];market.history=Array.isArray(market.history)?market.history:[];market.materialListings=Array.isArray(market.materialListings)?market.materialListings:[];market.materialHistory=Array.isArray(market.materialHistory)?market.materialHistory:[];market.stats={fees:Number(market.stats?.fees)||0,taxes:Number(market.stats?.taxes)||0,volume:Number(market.stats?.volume)||0,sales:Number(market.stats?.sales)||0,postage:Number(market.stats?.postage)||0};
if(!serviceDb.getState('market',null)){try{const raw=JSON.parse(fs.readFileSync(MARKET_FILE,'utf8'));if(raw&&typeof raw==='object'){market={...market,...raw,stats:{...market.stats,...raw.stats}};serviceDb.setState('market',market);}}catch{}}
let marketSaveTimer=null;
function queueMarketSave(){clearTimeout(marketSaveTimer);marketSaveTimer=setTimeout(()=>{try{serviceDb.setState('market',market);}catch(e){console.error('market db save failed:',e.message);}},160);}
let guildSaveTimer=null;
function queueGuildSave(){clearTimeout(guildSaveTimer);guildSaveTimer=setTimeout(()=>{try{serviceDb.setState('guilds',guilds);}catch(e){console.error('guild db save failed:',e.message);}},180);}
function dayKey(){return new Date().toISOString().slice(0,10);}
function guildLevel(g){return 1+Math.min(19,Math.floor(Math.sqrt(Math.max(0,g?.xp||0)/500)));}
function normalizeGuild(g){if(!g)return null;g.members=g.members&&typeof g.members==='object'?g.members:{};g.warehouse=Array.isArray(g.warehouse)?g.warehouse.map(sanitizeSavedItem).filter(Boolean).slice(0,MAX_GUILD_WAREHOUSE):[];g.gold=Math.max(0,Number(g.gold)||0);g.xp=Math.max(0,Number(g.xp)||0);if(g.questDay!==dayKey()){g.questDay=dayKey();g.quests=Object.fromEntries(GUILD_QUEST_DEFS.map(q=>[q.id,{progress:0,done:false}]));}else{g.quests=g.quests||Object.fromEntries(GUILD_QUEST_DEFS.map(q=>[q.id,{progress:0,done:false}]));for(const q of GUILD_QUEST_DEFS)if(!g.quests[q.id])g.quests[q.id]={progress:0,done:false};}return g;}
for(const g of Object.values(guilds))normalizeGuild(g);
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function dist2(a,b){const dx=a.x-b.x,dy=a.y-b.y;return dx*dx+dy*dy;}
function cleanText(v,max){return String(v??'').replace(/[<>]/g,'').replace(/[\u0000-\u001F\u007F]/g,'').trim().slice(0,max);}
function roomKey(v){return cleanText(v,12).toUpperCase().replace(/[^A-Z0-9가-힣_-]/g,'')||'GREENFIELD';}
function cleanClientId(v){const s=String(v??'');return /^[A-Za-z0-9_-]{16,100}$/.test(s)?s:'';}
function xpNeeded(level){const L=Math.max(1,Math.min(MAX_LEVEL,Number(level)||1));if(L<=10)return Math.round(85+(L-1)*52+Math.pow(L,1.28)*10);if(L<=30){const x=L-10;return Math.round(720+x*98+Math.pow(x,1.30)*13);}if(L<=60){const x=L-30;return Math.round(3200+x*145+Math.pow(x,1.34)*18);}const x=L-60;return Math.round(9300+x*230+Math.pow(x,1.38)*24);}
function masteryXpNeeded(level){return Math.floor(650+level*95+Math.pow(level+1,1.28)*22);}
function seasonXpNeeded(tier){return Math.floor(120+tier*42+Math.pow(tier+1,1.18)*8);}
function weeklyKey(now=Date.now()){const d=new Date(now);d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));const y=d.getUTCFullYear(),start=new Date(Date.UTC(y,0,1)),week=Math.ceil((((d-start)/86400000)+1)/7);return `${y}-W${String(week).padStart(2,'0')}`;}
function nextWeeklyResetAt(now=Date.now()){const d=new Date(now);const day=d.getUTCDay()||7;const add=8-day;d.setUTCDate(d.getUTCDate()+add);d.setUTCHours(0,0,0,0);return d.getTime();}
function defaultMastery(saved){return{power:Math.max(0,Math.min(50,Number(saved?.power)||0)),vitality:Math.max(0,Math.min(50,Number(saved?.vitality)||0)),haste:Math.max(0,Math.min(50,Number(saved?.haste)||0)),fortune:Math.max(0,Math.min(50,Number(saved?.fortune)||0))};}
function normalizeSeason(saved){if(saved?.id!==SEASON_ID)return{id:SEASON_ID,tier:0,xp:0};return{id:SEASON_ID,tier:Math.max(0,Math.min(SEASON_MAX_TIER,Number(saved.tier)||0)),xp:Math.max(0,Number(saved.xp)||0)};}
function grantSeasonTierReward(p,tier){p.gold+=180+tier*65;if(tier%5===0)addMaterial(p,'reforgeStone',1+Math.floor(tier/10));if(tier===10)rewardEquipment(p,Math.max(20,p.level),.6,'epic');if(tier===20)rewardEquipment(p,Math.max(30,p.level),.8,'legendary');if(tier===15)p.cosmeticsUnlocked?.add('legendaryAura');if(tier===25)p.cosmeticsUnlocked?.add('ancientGold');io.to(p.id).emit('systemMessage',`시즌 티어 ${tier} 달성! 시즌 보상이 지급되었습니다.`);}
function addSeasonXp(p,amount){if(!p?.season||p.season.id!==SEASON_ID)p.season=normalizeSeason(null);if(p.season.tier>=SEASON_MAX_TIER)return;p.season.xp+=Math.max(0,Math.floor(amount));while(p.season.tier<SEASON_MAX_TIER&&p.season.xp>=seasonXpNeeded(p.season.tier)){p.season.xp-=seasonXpNeeded(p.season.tier);p.season.tier++;grantSeasonTierReward(p,p.season.tier);}if(p.season.tier>=SEASON_MAX_TIER)unlockAchievement(p,'seasonMaster');}
function addMasteryXp(p,amount){if(p.level<MAX_LEVEL)return;p.masteryXp=(p.masteryXp||0)+Math.max(0,Math.floor(amount));while((p.masteryLevel||0)<999&&p.masteryXp>=masteryXpNeeded(p.masteryLevel||0)){p.masteryXp-=masteryXpNeeded(p.masteryLevel||0);p.masteryLevel=(p.masteryLevel||0)+1;p.masteryPoints=(p.masteryPoints||0)+1;io.to(p.id).emit('systemMessage',`초월 Lv.${p.masteryLevel} 달성! 초월 포인트 +1`);}addSeasonXp(p,Math.max(5,Math.round(amount*.04)));}
function unlockAchievement(p,id){if(!p||!ACHIEVEMENT_DEFS[id])return false;p.achievements=p.achievements||new Set();if(p.achievements.has(id))return false;const a=ACHIEVEMENT_DEFS[id];p.achievements.add(id);p.titles=p.titles||new Set(['rookie']);if(a.title)p.titles.add(a.title);p.gold+=a.gold||0;addSeasonXp(p,80);io.to(p.id).emit('systemMessage',`업적 달성: ${a.name}${a.title?` · 칭호 [${TITLE_DEFS[a.title]?.name}] 해금`:''}`);return true;}
function checkAchievements(p){if(!p)return;if(p.level>=MAX_LEVEL)unlockAchievement(p,'maxLevel');if((p.towerBest||0)>=10)unlockAchievement(p,'tower10');if((p.towerBest||0)>=25)unlockAchievement(p,'tower25');if((p.towerBest||0)>=50)unlockAchievement(p,'tower50');if((p.weeklyRaidWins||0)>=1)unlockAchievement(p,'weeklyRaid');if(Object.values(p.equipment||{}).some(it=>it?.rarity==='legendary'))unlockAchievement(p,'legendary');if((p.gold||0)>=50000)unlockAchievement(p,'wealth');if((p.nightmareClears||0)>=1)unlockAchievement(p,'nightmare');if((p.hellClears||0)>=1)unlockAchievement(p,'hell');if((p.season?.tier||0)>=SEASON_MAX_TIER)unlockAchievement(p,'seasonMaster');}
function endgameRankingView(){const rows=Object.entries(saves).map(([cid,v])=>({clientId:cid,name:v.name||'모험가',level:Number(v.level)||1,masteryLevel:Number(v.masteryLevel)||0,towerBest:Number(v.towerBest)||0,achievements:Array.isArray(v.achievements)?v.achievements.length:0,weeklyRaidWins:Number(v.weeklyRaidWins)||0}));const pack=(key)=>rows.slice().sort((a,b)=>b[key]-a[key]||b.level-a.level).slice(0,10).map((x,i)=>({rank:i+1,...x}));return{mastery:pack('masteryLevel'),tower:pack('towerBest'),achievements:pack('achievements')};}
function classDef(id){return CLASS_DEFS[id]||CLASS_DEFS.warrior;}
function advancedDef(p){return p?.advancedClass?ADVANCED_CLASSES[p.advancedClass]||null:null;}
function displayClassName(p){return advancedDef(p)?.name||classDef(p?.classId).name;}
function availableSkillsFor(p){const ids=[...(BASE_ACTIVE_SKILLS[p.classId]||[])];const adv=advancedDef(p);if(adv)ids.push(...adv.skills);return ids;}
function sanitizeActiveSkills(p,saved){const pool=availableSkillsFor(p),base=BASE_ACTIVE_SKILLS[p.classId]||[];const out=[base[0]||null,base[1]||null,null,null];if(Array.isArray(saved))for(let i=0;i<4;i++){const id=saved[i];if(id&&pool.includes(id)&&!out.includes(id))out[i]=id;}return out;}
function hasStatus(entity,id,now=Date.now()){return !!entity?.statuses?.[id]&&entity.statuses[id].until>now;}
function serializeStatuses(entity,now=Date.now()){return Object.entries(entity?.statuses||{}).filter(([,v])=>v.until>now).map(([id,v])=>({id,name:STATUS_DEFS[id]?.name||id,remaining:Math.max(0,v.until-now)}));}
function dirVector(f){return f==='up'?[0,-1]:f==='down'?[0,1]:f==='left'?[-1,0]:[1,0];}

function defaultRegionStories(saved){const out={};for(const r of WORLD_REGIONS){const row=saved?.[r.id]||{};out[r.id]={stage:Math.max(0,Math.min(REGION_STORY_DEFS[r.id]?.length||0,Number(row.stage)||0)),progress:Math.max(0,Number(row.progress)||0),completed:!!row.completed};if(out[r.id].stage>=(REGION_STORY_DEFS[r.id]?.length||0))out[r.id].completed=true;}return out;}
function currentRegionStory(p,regionId){const st=p.regionStories?.[regionId],defs=REGION_STORY_DEFS[regionId]||[];return st&&!st.completed?defs[st.stage]||null:null;}
function progressRegionStory(p,event,data={}){const regionId=data.region||regionAt(p.x,p.y)?.id,st=p.regionStories?.[regionId],q=currentRegionStory(p,regionId);if(!st||!q||q.event!==event)return false;if(q.target&&q.target!==(data.target||data.id))return false;st.progress=Math.min(q.goal,(st.progress||0)+1);if(st.progress<q.goal){savePlayer(p);return true;}st.progress=0;st.stage++;if(st.stage>=(REGION_STORY_DEFS[regionId]?.length||0))st.completed=true;p.gold+=q.rewardGold||0;awardXp(p,q.rewardXp||0);io.to(p.id).emit('questPresentation',{kind:'complete',title:q.title,reward:`${q.rewardGold||0}G · EXP ${q.rewardXp||0}`});const next=currentRegionStory(p,regionId);if(next)io.to(p.id).emit('questPresentation',{kind:'accept',title:next.title,text:next.text});else{io.to(p.id).emit('systemMessage',`${WORLD_REGIONS.find(r=>r.id===regionId)?.name||regionId} 지역 스토리 완료!`);p.storyFlags=p.storyFlags||{};const flag=`regionCinematic_${regionId}`;const cine=REGION_COMPLETION_CINEMATICS[regionId];if(cine&&!p.storyFlags[flag]){p.storyFlags[flag]=true;io.to(p.id).emit('worldCinematic',{...cine,kicker:'REGION STORY'});}}savePlayer(p);return true;}
function createLivingNpcs(){const out=new Map(),now=Date.now();for(const [region,rows] of Object.entries(REGION_LIVING_NPCS))for(const def of rows){out.set(def.id,{...def,region,x:def.homeX,y:def.homeY,pathIndex:0,action:'idle',nextActionAt:now+1200+Math.random()*2400,nextSpeakAt:now+5000+Math.random()*9000,speech:'',speechUntil:0});}return out;}
function livingNpcView(world,now=Date.now()){return Array.from(world.livingNpcs?.values()||[]).map(n=>({id:n.id,name:n.name,sprite:n.sprite,role:n.role,region:n.region,x:n.x,y:n.y,action:n.action,speech:n.speechUntil>now?n.speech:'',speechRemaining:Math.max(0,(n.speechUntil||0)-now)}));}
function hubEvolutionView(p){return REGION_HUBS.map(h=>{const st=p.regionStories?.[h.region]||{stage:0,completed:false},phase=st.completed?2:st.stage>=1?1:0;return{id:h.id,region:h.region,name:h.name,x:h.x,y:h.y,phase,stage:st.stage||0,completed:!!st.completed,label:phase===2?'안정화 완료':phase===1?'재정비 중':'긴급 거점'};});}
function worldEvolutionView(p){const completed=WORLD_REGIONS.filter(r=>p.regionStories?.[r.id]?.completed).length;return{completedRegions:completed,totalRegions:WORLD_REGIONS.length,capitalPhase:completed>=6?3:completed>=3?2:completed>=1?1:0};}
function updateLivingNpcs(world,dt,now){if(!world.livingNpcs)return;for(const npc of world.livingNpcs.values()){const incident=world.regionalIncident?.region===npc.region;if(incident){npc.action='alert';const hub=REGION_HUBS.find(h=>h.region===npc.region);if(hub){const dx=hub.x-npc.x,dy=hub.y-npc.y,d=Math.hypot(dx,dy)||1;if(d>105){npc.x+=dx/d*npc.speed*.55*dt;npc.y+=dy/d*npc.speed*.55*dt;}}if(now>npc.nextSpeakAt){npc.speech='습격이다! 거점 주변을 지켜 줘!';npc.speechUntil=now+3400;npc.nextSpeakAt=now+9000;}continue;}if(npc.action==='walk'){const target=npc.path[npc.pathIndex%npc.path.length],dx=target[0]-npc.x,dy=target[1]-npc.y,d=Math.hypot(dx,dy)||1;if(d<7){npc.x=target[0];npc.y=target[1];npc.action=npc.pathIndex%2?'work':'idle';npc.nextActionAt=now+1800+Math.random()*2800;npc.pathIndex=(npc.pathIndex+1)%npc.path.length;}else{npc.x+=dx/d*npc.speed*dt;npc.y+=dy/d*npc.speed*dt;}}else if(now>=npc.nextActionAt){npc.action='walk';}if(now>=npc.nextSpeakAt){const lines=npc.lines||[];if(lines.length){npc.speech=lines[Math.floor(Math.random()*lines.length)];npc.speechUntil=now+3200;}npc.nextSpeakAt=now+9000+Math.random()*11000;}}
  if(now>=(world.nextNpcBanterAt||0)){const activeRegions=[...new Set(Array.from(world.players.values()).filter(p=>p.zone==='field').map(p=>regionAt(p.x,p.y).id))];if(activeRegions.length){const region=activeRegions[Math.floor(Math.random()*activeRegions.length)],rows=Array.from(world.livingNpcs.values()).filter(n=>n.region===region),pairs=REGION_BANTER[region]||[];if(rows.length>=2&&pairs.length){const pair=pairs[Math.floor(Math.random()*pairs.length)];rows[0].speech=pair[0];rows[0].speechUntil=now+4200;rows[0].action='talk';rows[1].speech=pair[1];rows[1].speechUntil=now+5200;rows[1].action='talk';rows[0].nextActionAt=rows[1].nextActionAt=now+5400;}}world.nextNpcBanterAt=now+15000+Math.random()*14000;}}
function startRegionalIncident(world,now=Date.now()){if(world.regionalIncident)return;const occupied=[...new Set(Array.from(world.players.values()).filter(p=>p.zone==='field').map(p=>regionAt(p.x,p.y).id))];if(!occupied.length){world.nextRegionalIncidentAt=now+30000;return;}const region=occupied[Math.floor(Math.random()*occupied.length)],def=REGION_INCIDENT_DEFS[region],hub=REGION_HUBS.find(h=>h.region===region);if(!def||!hub)return;const id=randomId('regevt'),monsterIds=[];for(let i=0;i<def.goal;i++){const a=i/def.goal*Math.PI*2,r=145+(i%3)*42,pos={x:hub.x+Math.cos(a)*r,y:hub.y+Math.sin(a)*r,eventId:id},m=spawnMonster(world,def.monster,'field',pos);m.respawnAt=Number.MAX_SAFE_INTEGER;monsterIds.push(m.id);}world.regionalIncident={id,region,name:def.name,target:def.monster,goal:def.goal,kills:0,x:hub.x,y:hub.y,endsAt:now+90000,contributors:new Set(),monsterIds};emitZone(world,'field','systemMessage',`지역 사건 발생 · ${def.name} (${WORLD_REGIONS.find(r=>r.id===region)?.name})`);}
function finishRegionalIncident(world,success,now=Date.now()){const ev=world.regionalIncident;if(!ev)return;const def=REGION_INCIDENT_DEFS[ev.region];for(const mid of ev.monsterIds||[])world.monsters.delete(mid);if(success){for(const p of world.players.values()){if(!ev.contributors.has(p.clientId))continue;p.gold+=def.rewardGold;awardXp(p,def.rewardXp);p.storyFlags=p.storyFlags||{};const key=`regionIncident_${ev.region}`;p.storyFlags[key]=(Number(p.storyFlags[key])||0)+1;io.to(p.id).emit('questPresentation',{kind:'complete',title:`지역 사건 해결 · ${def.name}`,reward:`${def.rewardGold}G · EXP ${def.rewardXp}`});if(p.storyFlags[key]===1)io.to(p.id).emit('worldCinematic',{kicker:'WORLD EVENT',title:def.name,scenes:[{speaker:REGION_HUBS.find(h=>h.region===ev.region)?.npc.name||'지역 주민',text:'거점이 무너지기 전에 막아냈어. 모두가 네 싸움을 봤어.'},{speaker:'기록',text:'위기가 지나가자 흩어졌던 주민들이 다시 길로 나오고, 거점에는 평소의 소리가 돌아오기 시작했다.'}]});savePlayer(p);}emitZone(world,'field','systemMessage',`지역 사건 해결 · ${def.name}`);}else emitZone(world,'field','systemMessage',`지역 사건 종료 · ${def.name} 방어에 실패했습니다.`);world.regionalIncident=null;world.nextRegionalIncidentAt=now+(success?150000:90000);}
function progressRegionalIncident(world,p,m){const ev=world.regionalIncident;if(!ev||m.eventId!==ev.id)return false;ev.kills=Math.min(ev.goal,ev.kills+1);ev.contributors.add(p.clientId);io.to(p.id).emit('systemMessage',`${ev.name} · ${ev.kills}/${ev.goal}`);if(ev.kills>=ev.goal)finishRegionalIncident(world,true,Date.now());return true;}
function updateRegionalIncident(world,now=Date.now()){if(world.regionalIncident){if(now>=world.regionalIncident.endsAt)finishRegionalIncident(world,false,now);return;}if(world.activeFieldEvent){if(now>=(world.nextRegionalIncidentAt||0))world.nextRegionalIncidentAt=now+30000;return;}if(now>=(world.nextRegionalIncidentAt||0))startRegionalIncident(world,now);}
function regionalIncidentView(world,now=Date.now()){const e=world.regionalIncident;if(!e)return null;return{id:e.id,region:e.region,name:e.name,target:e.target,goal:e.goal,kills:e.kills,x:e.x,y:e.y,remaining:Math.max(0,e.endsAt-now)};}
function nearestLivingNpc(world,p,r=95){let best=null,bestD=r*r;for(const n of world.livingNpcs?.values()||[]){if(n.region!==regionAt(p.x,p.y).id)continue;const d=(p.x-n.x)**2+(p.y-n.y)**2;if(d<bestD){bestD=d;best=n;}}return best;}
function markTreasure(p,id){if(!TREASURE_CATALOG.some(t=>t.id===id))return false;p.treasures=p.treasures||new Set();if(p.treasures.has(id))return false;p.treasures.add(id);const n=p.treasures.size;if([6,12,TREASURE_CATALOG.length].includes(n)){const bonus=n===TREASURE_CATALOG.length?1600:n===12?800:400;p.gold+=bonus;io.to(p.id).emit('systemMessage',`월드 보물 도감 ${n}/${TREASURE_CATALOG.length} 달성! 수집 보너스 ${bonus}G`);}savePlayer(p);return true;}
function checkWorldDiscovery(p,now=Date.now()){if(p.zone!=='field'||now-(p.lastDiscoveryCheck||0)<350)return;p.lastDiscoveryCheck=now;p.discoveries=p.discoveries||new Set();for(const d of DISCOVERY_POINTS){if(p.discoveries.has(d.id))continue;if((p.x-d.x)**2+(p.y-d.y)**2>125**2)continue;p.discoveries.add(d.id);p.gold+=45;io.to(p.id).emit('discoveryFound',{id:d.id,name:d.name,region:d.region});io.to(p.id).emit('systemMessage',`새 장소 발견: ${d.name} · 45G`);progressRegionStory(p,'discover',{region:d.region,target:d.id});savePlayer(p);}}
function discoveryProgressView(p){const rows=WORLD_REGIONS.map(r=>{const pts=DISCOVERY_POINTS.filter(x=>x.region===r.id),trs=TREASURE_CATALOG.filter(x=>x.region===r.id),foundPts=pts.filter(x=>p.discoveries?.has(x.id)).length,foundTr=trs.filter(x=>p.treasures?.has(x.id)).length,total=pts.length+trs.length,found=foundPts+foundTr;return{id:r.id,name:r.name,found,total,pct:total?Math.round(found/total*100):100,story:p.regionStories?.[r.id]||{stage:0,progress:0,completed:false},storyQuest:currentRegionStory(p,r.id)};});const found=rows.reduce((a,r)=>a+r.found,0),total=rows.reduce((a,r)=>a+r.total,0);return{found,total,pct:total?Math.round(found/total*100):100,regions:rows,points:DISCOVERY_POINTS.map(d=>({...d,found:!!p.discoveries?.has(d.id)})),treasures:TREASURE_CATALOG.map(t=>({...t,found:!!p.treasures?.has(t.id)})),miniDungeons:Object.entries(MINI_DUNGEON_DEFS).map(([id,d])=>({id,name:d.name,region:d.region,minLevel:d.minLevel,x:d.x,y:d.y,completed:!!p.storyFlags?.[`mini_${id}`]}))};}
function miniDefForZone(zone,world){if(!zone?.startsWith('explore:'))return null;const inst=world?.explorations.get(zone.slice(8));return inst?MINI_DUNGEON_DEFS[inst.type]||null:null;}
function explorationBlocked(zone,x,y,r,world){const inst=world?.explorations.get(zone.slice(8)),def=inst&&MINI_DUNGEON_DEFS[inst.type];if(!inst||!def)return false;const walls=[{x:0,y:0,w:def.width,h:48},{x:0,y:def.height-48,w:def.width,h:48},{x:0,y:0,w:48,h:def.height},{x:def.width-48,y:0,w:48,h:def.height},{x:470,y:80,w:54,h:250},{x:470,y:470,w:54,h:250}];if(!inst.doorOpen)walls.push(def.door);return walls.some(o=>rectCircleHit(x,y,r,o));}
function createMiniExploration(world,p,type){const def=MINI_DUNGEON_DEFS[type];if(!def)return false;if(p.level<def.minLevel){io.to(p.id).emit('systemMessage',`${def.name}은 Lv.${def.minLevel}부터 탐험할 수 있습니다.`);return true;}const id=randomId('xp').slice(-12),zone=`explore:${id}`,inst={id,type,zone,ownerId:p.id,createdAt:Date.now(),activated:new Set(),doorOpen:false,claimed:false};world.explorations.set(id,inst);for(let i=0;i<6;i++){const mt=def.mobs[i%def.mobs.length],m=spawnMonster(world,mt,zone,{x:230+(i%3)*160,y:190+Math.floor(i/3)*400});m.respawnAt=Number.MAX_SAFE_INTEGER;}p.zone=zone;p.mounted=false;p.x=120;p.y=def.height/2;p.hp=p.maxHp;p.statuses={};p.invulnerableUntil=Date.now()+1200;io.to(p.id).emit('dungeonEvent',{title:def.name,text:'주변 장치를 찾아 모두 작동시키면 봉인문이 열린다. X로 스위치/레버를 조사하라.'});return true;}
function handleMiniExplorationInteract(world,p){const id=p.zone.slice(8),inst=world.explorations.get(id),def=inst&&MINI_DUNGEON_DEFS[inst.type];if(!inst||!def)return false;const exit={x:105,y:def.height/2};if((p.x-exit.x)**2+(p.y-exit.y)**2<=95**2){p.zone='field';p.x=def.x+80;p.y=def.y+40;p.invulnerableUntil=Date.now()+900;io.to(p.id).emit('systemMessage',`${def.name}에서 나왔습니다.`);return true;}let nearest=null,best=95**2;for(const z of def.puzzles){const d=(p.x-z.x)**2+(p.y-z.y)**2;if(d<best){best=d;nearest=z;}}if(nearest){if(inst.activated.has(nearest.id)){io.to(p.id).emit('systemMessage',`${nearest.name}은 이미 작동 중입니다.`);return true;}inst.activated.add(nearest.id);emitZone(world,p.zone,'puzzleFx',{x:nearest.x,y:nearest.y,kind:nearest.kind,name:nearest.name});io.to(p.id).emit('systemMessage',`${nearest.name} 작동 · ${inst.activated.size}/${def.puzzles.length}`);if(inst.activated.size>=def.puzzles.length){inst.doorOpen=true;emitZone(world,p.zone,'dungeonEvent',{title:'봉인 해제',text:'멀리서 굉음이 울린다. 심층으로 향하는 문이 열렸다.'});}return true;}const rp=def.relicPos;if((p.x-rp.x)**2+(p.y-rp.y)**2<=105**2){if(!inst.doorOpen)return io.to(p.id).emit('systemMessage','봉인문이 닫혀 있어 유물에 접근할 수 없습니다.'),true;if(inst.claimed)return io.to(p.id).emit('systemMessage','이 탐험지의 유물은 이미 회수했습니다.'),true;inst.claimed=true;p.storyFlags[`mini_${inst.type}`]=true;p.gold+=def.rewardGold;awardXp(p,def.rewardXp);addMaterial(p,'reforgeStone',2);markTreasure(p,`relic:${inst.type}`);progressRegionStory(p,'mini',{region:def.region,target:inst.type});io.to(p.id).emit('questPresentation',{kind:'complete',title:`탐험 완료 · ${def.name}`,reward:`${def.rewardGold}G · EXP ${def.rewardXp} · 재련석 2`});savePlayer(p);return true;}io.to(p.id).emit('systemMessage','스위치, 레버, 유물 또는 출구 가까이에서 X를 누르세요.');return true;}
function townAt(x,y){return TOWNS.find(t=>(x-t.x)**2+(y-t.y)**2<=t.radius**2)||null;}
function isTown(x,y){return !!townAt(x,y);}
function regionAt(x,y){const core=WORLD_REGIONS.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h);if(core)return core;const frontier=WORLD_FRONTIERS.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h);if(frontier){const base=WORLD_REGIONS.find(r=>r.id===frontier.id)||WORLD_REGIONS[0];return{...base,name:frontier.name,frontier:true};}return WORLD_REGIONS[0];}
function worldTimeInfo(world,now=Date.now()){const t=((now-world.createdAt)%DAY_CYCLE_MS)/DAY_CYCLE_MS;const hour=Math.floor(t*24);const phase=hour>=6&&hour<18?'day':hour>=18&&hour<20?'sunset':hour>=20||hour<5?'night':'dawn';return{progress:t,hour,phase,isNight:phase==='night'};}
function nearPoint(p,pt,r=160){return p.zone==='field'&&(p.x-pt.x)**2+(p.y-pt.y)**2<=r*r;}
function dungeonEntranceForType(type){return DUNGEON_ENTRANCES.find(e=>e.type===type)||null;}
function nearDungeonEntrance(p,type,r=175){const e=dungeonEntranceForType(type);return !!e&&p.zone==='field'&&(p.x-e.x)**2+(p.y-e.y)**2<=r*r;}
function rectCircleHit(x,y,r,o){const nx=Math.max(o.x,Math.min(x,o.x+o.w)),ny=Math.max(o.y,Math.min(y,o.y+o.h));return (x-nx)**2+(y-ny)**2<r*r;}
function hazardContains(h,x,y,r=0){if(h.shape==='circle')return (x-h.x)**2+(y-h.y)**2<=(h.r+r)**2;return x+r>h.x&&x-r<h.x+h.w&&y+r>h.y&&y-r<h.y+h.h;}
function fieldHazardActive(h,now=Date.now(),world=null){if(!h.period)return true;const base=world?.createdAt||0,phase=((now-base+(h.offset||0))%h.period+h.period)%h.period;return phase<h.activeMs;}
function fieldHazardsAt(x,y,now=Date.now(),world=null){return FIELD_HAZARDS.filter(h=>hazardContains(h,x,y,8)&&fieldHazardActive(h,now,world));}
function gateState(world,id){if(!world?.fieldGates)return null;return world.fieldGates[id]||null;}
function gateOpen(world,def,now=Date.now()){const st=gateState(world,def.id);return !!st&&st.openUntil>now;}
function fieldGateBlocked(x,y,r,world){if(!world)return false;for(const def of FIELD_GATES){if(gateOpen(world,def))continue;if(rectCircleHit(x,y,r,def.gate))return true;}return false;}
function fieldBlocked(x,y,r=PLAYER_RADIUS,world=null){
  for(const river of WORLD_RIVERS){if(x+r>river.x&&x-r<river.x+river.w&&y+r>river.y&&y-r<river.y+river.h){const onBridge=river.bridges?.some(b=>y>=b.y1-r&&y<=b.y2+r);if(!onBridge)return true;}}
  for(const o of WORLD_OBSTACLES){if(o.shape==='circle'){if((x-o.x)**2+(y-o.y)**2<(r+o.r)**2)return true;}else if(rectCircleHit(x,y,r,o))return true;}
  for(const b of WORLD_BUILDINGS)if(rectCircleHit(x,y,r,{x:b.x,y:b.y,w:b.w,h:b.h}))return true;
  if(fieldGateBlocked(x,y,r,world))return true;
  return false;
}
function interiorBlocked(zone,x,y,r=PLAYER_RADIUS){for(const o of interiorObstaclesForZone(zone))if(rectCircleHit(x,y,r,o))return true;return false;}
function zoneBlocked(zone,x,y,r,world){if(zone==='field')return fieldBlocked(x,y,r,world);if(zone.startsWith('interior:'))return interiorBlocked(zone,x,y,r);if(zone.startsWith('explore:'))return explorationBlocked(zone,x,y,r,world);return false;}
function moveWithCollision(entity,dx,dy,dt,zc,world){const r=entity.radius||PLAYER_RADIUS,nx=clamp(entity.x+dx*dt,r,zc.width-r),ny=clamp(entity.y+dy*dt,r,zc.height-r);if(!zoneBlocked(entity.zone,nx,entity.y,r,world))entity.x=nx;if(!zoneBlocked(entity.zone,entity.x,ny,r,world))entity.y=ny;}
function interiorDefForZone(zone){return zone.startsWith('interior:')?INTERIOR_DEFS[zone.slice(9)]||null:null;}
function servicePointFor(p,key){const def=interiorDefForZone(p?.zone||'');if(!def||!def.services?.includes(key))return null;return def.serviceNpcs?.[key]||null;}
function serviceNear(p,key,r=190){if(!p)return false;if(p.zone==='field')return nearPoint(p,NPCS[key],r);const pt=servicePointFor(p,key);return !!pt&&(p.x-pt.x)**2+(p.y-pt.y)**2<=r*r;}
function emitZone(world,zone,event,data){for(const q of world.players.values())if(q.zone===zone)io.to(q.id).emit(event,data);}
function randomId(prefix='i'){return prefix+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,9);}
function zoneConfig(zone,world){
  if(zone==='field')return{...FIELD,town:TOWN,towns:TOWNS,regions:WORLD_REGIONS,portals:WORLD_PORTALS,zone};
  if(zone==='raid')return{...RAID_SIZE,town:null,zone};
  if(zone==='weeklyraid')return{...WEEKLY_RAID_SIZE,town:null,zone};
  if(zone.startsWith('tower:'))return{...TOWER_SIZE,town:null,zone};
  if(zone.startsWith('guildraid:'))return{...GUILD_RAID_SIZE,town:null,zone};
  if(zone.startsWith('interior:')){const def=interiorDefForZone(zone);if(def)return{width:def.width,height:def.height,theme:'interior',town:null,zone,interior:def};}
  if(zone.startsWith('explore:')){const def=miniDefForZone(zone,world);if(def)return{width:def.width,height:def.height,theme:def.theme,town:null,zone};}
  if(zone.startsWith('dungeon:')){const id=zone.slice(8),inst=world?.dungeons.get(id),def=DUNGEON_DEFS[inst?.type]||DUNGEON_DEFS.abyss;return{width:def.width,height:def.height,theme:def.theme,town:null,zone};}
  return{...FIELD,town:TOWN,zone:'field'};
}
function spawnPointForZone(zone){if(zone.startsWith('interior:'))return{x:480,y:560};if(zone.startsWith('explore:'))return{x:120,y:400};if(zone==='raid')return{x:170,y:550};if(zone==='weeklyraid')return{x:170,y:625};if(zone.startsWith('tower:'))return{x:115,y:TOWER_SIZE.height/2};if(zone.startsWith('guildraid:'))return{x:150,y:550};if(zone.startsWith('dungeon:'))return{x:120,y:550};return{x:TOWN.x+Math.random()*90-45,y:TOWN.y+70+Math.random()*60};}
function fieldRandomSpawn(type='slime'){
  const zones={
    slime:[1050,700,1750,1550],meadowGuardian:[1690,1430,1730,1470],wolf:[1550,850,2600,1900],goblin:[2200,700,3400,2050],orc:[2800,1500,4200,2700],golem:[3600,2200,4300,3800],
    iceWolf:[3650,350,7900,1850],iceGolem:[4200,450,7900,1800],scorpion:[450,2350,2350,5300],desertRaider:[700,2350,2380,5300],
    ruinSentinel:[2600,2350,4200,5300],lavaBeast:[4400,2200,7900,5300],frostMammoth:[5460,910,5640,1090],sandWyrm:[1960,3330,2140,3510],
    ruinColossus:[3890,3450,4070,3630],volcanoWyrm:[5460,3590,5640,3770]
  };
  const z=zones[type]||[1000,600,FIELD.width-250,FIELD.height-250];let p;do{p={x:z[0]+Math.random()*(z[2]-z[0]),y:z[1]+Math.random()*(z[3]-z[1])};}while(isTown(p.x,p.y)||fieldBlocked(p.x,p.y,32));return p;
}

function setIdForRarity(rarity){if(rarity==='legendary')return'dragon';if(rarity==='epic')return Math.random()<.8?'abyss':null;if(rarity==='rare')return Math.random()<.55?'gale':null;return null;}
function setModifiers(p){
  const counts={};for(const item of Object.values(p.equipment||{})){if(item?.setId)counts[item.setId]=(counts[item.setId]||0)+1;}
  const out={atk:0,hp:0,def:0,speed:0,crit:0,atkPct:0,skillMul:0,active:[]};
  for(const [setId,count] of Object.entries(counts)){
    const def=SET_DEFS[setId];if(!def)continue;
    for(const threshold of [2,3,4])if(count>=threshold&&def['stats'+threshold]){const s=def['stats'+threshold];for(const k of Object.keys(s))out[k]=(out[k]||0)+s[k];out.active.push({setId,name:def.name,count,threshold,text:def.bonuses[threshold]});}
  }
  return out;
}
function skillModifiers(p){
  const r=p.skillTree||{},set=setModifiers(p);let mod={atkPct:set.atkPct||0,hp:0,def:0,speed:0,crit:0,basicMul:1,skillMul:1+(set.skillMul||0),skillCdPct:0};
  if(p.classId==='warrior'){mod.atkPct+=(r.fury||0)*.05;mod.hp+=(r.fortress||0)*18;mod.def+=(r.fortress||0)*2;mod.skillMul+=(r.cyclone||0)*.12;mod.skillCdPct+=(r.cyclone||0)*.04;}
  else if(p.classId==='archer'){mod.crit+=(r.eagle||0)*.025;mod.atkPct+=(r.hunter||0)*.05;mod.skillMul+=(r.rain||0)*.12;}
  else if(p.classId==='mage'){mod.atkPct+=(r.arcane||0)*.06;mod.hp+=(r.barrier||0)*12;mod.def+=(r.barrier||0)*3;mod.skillMul+=(r.inferno||0)*.15;mod.skillCdPct+=(r.inferno||0)*.03;}
  else if(p.classId==='rogue'){mod.crit+=(r.fatal||0)*.03;mod.speed+=(r.shadow||0)*7;mod.skillMul+=(r.execution||0)*.15;}
  else if(p.classId==='cleric'){mod.atkPct+=(r.faith||0)*.05;mod.hp+=(r.faith||0)*8+(r.grace||0)*16;mod.def+=(r.grace||0)*2;mod.skillMul+=(r.hymn||0)*.12;mod.skillCdPct+=(r.hymn||0)*.03;}
  else if(p.classId==='spear'){mod.atkPct+=(r.reach||0)*.05;mod.crit+=(r.reach||0)*.01;mod.speed+=(r.footwork||0)*6;mod.skillMul+=(r.impale||0)*.13;mod.skillCdPct+=(r.impale||0)*.02;}
  const adv=advancedDef(p);if(adv){mod.atkPct+=adv.atkPct||0;mod.hpPct=adv.hpPct||0;mod.def+=adv.def||0;mod.speed+=adv.speed||0;mod.crit+=adv.crit||0;mod.skillMul+=adv.skillMul||0;}
  for(const item of Object.values(p.equipment||{}))for(const aff of item?.affixes||[])if(aff.type==='skill')mod.skillMul+=aff.value||0;
  return mod;
}
function equipmentStats(p){
  const out={atk:0,hp:0,def:0,speed:0,crit:0};
  for(const item of Object.values(p.equipment||{})){if(!item)continue;const mul=1+(item.enhance||0)*.08;out.atk+=(item.atk||0)*mul;out.hp+=(item.hp||0)*mul;out.def+=(item.def||0)*mul;out.speed+=(item.speed||0)*mul;out.crit+=(item.crit||0)*mul;for(const aff of item.affixes||[]){if(aff.type==='atk')out.atk+=aff.value||0;else if(aff.type==='hp')out.hp+=aff.value||0;else if(aff.type==='def')out.def+=aff.value||0;else if(aff.type==='speed')out.speed+=aff.value||0;else if(aff.type==='crit')out.crit+=aff.value||0;}}
  const set=setModifiers(p);out.atk+=set.atk;out.hp+=set.hp;out.def+=set.def;out.speed+=set.speed;out.crit+=set.crit;return out;
}
function refreshStats(p,fullHeal=false){
  const c=classDef(p.classId),e=equipmentStats(p),s=skillModifiers(p),pet=petBonuses(p),oldMax=p.maxHp||c.baseHp,oldHp=p.hp??oldMax;
  const mastery=p.mastery||{power:0,vitality:0,haste:0,fortune:0};
  const baseHp=c.baseHp+(p.level-1)*c.hpPerLevel+(p.upgrades.vit||0)*14+e.hp+s.hp;p.maxHp=Math.round(baseHp*(1+(s.hpPct||0)+(pet.hpPct||0)+(mastery.vitality||0)*.006));
  const raw=c.baseAttack+(p.level-1)*c.attackPerLevel+(p.upgrades.str||0)*3+e.atk;p.attack=Math.round(raw*(1+s.atkPct+(pet.atkPct||0)+(mastery.power||0)*.005));
  p.defense=Math.max(0,Math.round(e.def+s.def+(pet.def||0)));p.speed=Math.max(120,c.speed+(p.upgrades.agi||0)*4+e.speed+s.speed+(mastery.haste||0)*.8);p.crit=Math.min(BALANCE_PROFILE.critCap,c.crit+(p.upgrades.luck||0)*.015+e.crit+s.crit+(pet.crit||0)+(mastery.fortune||0)*.002);
  p.hp=fullHeal?p.maxHp:Math.min(p.maxHp,Math.max(1,Math.round(oldHp*p.maxHp/Math.max(1,oldMax))));
}
function rarityRoll(boost=0){const r=Math.random(),legendary=BALANCE_PROFILE.rarity.legendary+boost*.035,epic=BALANCE_PROFILE.rarity.epic+boost*.10,rare=BALANCE_PROFILE.rarity.rare+boost*.18;if(r<legendary)return'legendary';if(r<legendary+epic)return'epic';if(r<legendary+epic+rare)return'rare';return'common';}
function itemName(slot,rarity,classId){const idx=RARITY_ORDER[rarity];if(slot==='weapon')return WEAPON_NAMES[classId]?.[idx]||WEAPON_NAMES.warrior[idx];if(slot==='armor')return ARMOR_NAMES[idx];if(slot==='boots')return BOOT_NAMES[idx];return RING_NAMES[idx];}
function generateAffixes(rarity,level){const count=rarity==='legendary'?3:rarity==='epic'?2:rarity==='rare'?1:(Math.random()<.22?1:0),pool=Object.keys(AFFIX_TYPES),out=[];for(let i=0;i<count&&pool.length;i++){const idx=Math.floor(Math.random()*pool.length),type=pool.splice(idx,1)[0],tier=1+RARITY_ORDER[rarity]*.55,L=Math.max(1,level);let value=0;if(type==='atk')value=Math.round((2+L*.55)*tier);else if(type==='hp')value=Math.round((10+L*2.2)*tier);else if(type==='def')value=Math.round((1+L*.28)*tier);else if(type==='speed')value=Math.round((1+L*.10)*tier);else if(type==='crit')value=Number((.008+L*.0011*tier).toFixed(4));else if(type==='skill')value=Number((.025+.008*RARITY_ORDER[rarity]+L*.0008).toFixed(4));out.push({type,value,name:AFFIX_TYPES[type].name});}return out;}
function materialName(id){return MATERIAL_DEFS[id]?.name||id;}
function addMaterial(p,id,count=1){if(!MATERIAL_DEFS[id]||count<=0)return;p.materials[id]=(p.materials[id]||0)+Math.floor(count);}
function rewardKillMaterial(p,type){const map={slime:'slimeGel',wolf:'beastFang',goblin:'goblinScrap',orc:'orcCore',golem:'reforgeStone',sprout:'slimeGel',skeleton:'abyssShard',cultist:'abyssShard',emberling:'flameCore',iceWolf:'beastFang',iceGolem:'reforgeStone',scorpion:'beastFang',desertRaider:'goblinScrap',ruinSentinel:'abyssShard',lavaBeast:'flameCore',frostMammoth:'reforgeStone',sandWyrm:'reforgeStone',ruinColossus:'abyssShard',volcanoWyrm:'flameCore'};const id=map[type];if(id)addMaterial(p,id,type==='golem'?2:1);}
function reforgeInfo(item){return{cost:Math.round(180+item.level*38+RARITY_ORDER[item.rarity]*260),stones:item.rarity==='legendary'?2:1};}
function generateEquipment(level=1,rarity='common',classId='warrior',slot=null){
  slot=slot||['weapon','armor','boots','ring'][Math.floor(Math.random()*4)];const mult=RARITIES[rarity].mult,L=Math.max(1,level);const item={id:randomId('item'),name:itemName(slot,rarity,classId),slot,rarity,level:L,classReq:slot==='weapon'?classId:null,atk:0,hp:0,def:0,speed:0,crit:0,enhance:0,enhancePity:0,setId:setIdForRarity(rarity),affixes:generateAffixes(rarity,L)};
  if(slot==='weapon')item.atk=Math.round((5+L*2.2)*mult);if(slot==='armor'){item.hp=Math.round((20+L*5.5)*mult);item.def=Math.round((3+L*.9)*mult);}if(slot==='boots'){item.speed=Math.round((3+L*.75)*mult);item.def=Math.round((1+L*.35)*mult);}if(slot==='ring'){item.crit=Number(((.012+L*.0028)*mult).toFixed(4));item.atk=Math.round((1+L*.7)*mult);}
  const affScore=(item.affixes||[]).reduce((a,x)=>a+(x.type==='hp'?x.value*.6:x.type==='crit'||x.type==='skill'?x.value*1100:x.value*5),0),score=item.atk*3+item.hp*.7+item.def*5+item.speed*4+item.crit*900+affScore;item.price=Math.max(25,Math.round((40+L*25+score*2.2)*RARITIES[rarity].sell));return item;
}
function sanitizeSavedItem(item){if(!item||typeof item!=='object'||!item.id||!SLOT_NAMES[item.slot]||!RARITIES[item.rarity])return null;const affixes=Array.isArray(item.affixes)?item.affixes.filter(a=>AFFIX_TYPES[a?.type]).slice(0,3).map(a=>({type:a.type,value:Math.max(0,Number(a.value)||0),name:AFFIX_TYPES[a.type].name})):[];return{id:String(item.id).slice(0,80),name:cleanText(item.name,40)||'장비',slot:item.slot,rarity:item.rarity,level:Math.max(1,Math.min(99,Number(item.level)||1)),classReq:CLASS_DEFS[item.classReq]?item.classReq:null,atk:Math.max(0,Number(item.atk)||0),hp:Math.max(0,Number(item.hp)||0),def:Math.max(0,Number(item.def)||0),speed:Math.max(0,Number(item.speed)||0),crit:Math.max(0,Number(item.crit)||0),price:Math.max(1,Number(item.price)||20),enhance:Math.max(0,Math.min(15,Number(item.enhance)||0)),enhancePity:Math.max(0,Math.min(6,Number(item.enhancePity)||0)),setId:SET_DEFS[item.setId]?item.setId:null,affixes};}
function addItem(p,item){if(p.inventory.length>=MAX_INVENTORY)return false;p.inventory.push(item);return true;}
function sanitizeMail(m){if(!m||typeof m!=='object')return null;const attachment=m.attachment&&typeof m.attachment==='object'?{gold:Math.max(0,Math.floor(Number(m.attachment.gold)||0)),item:sanitizeSavedItem(m.attachment.item)}:{gold:0,item:null};return{id:String(m.id||randomId('mail')).slice(0,80),from:cleanText(m.from||'시스템',24)||'시스템',title:cleanText(m.title||'우편',40)||'우편',body:cleanText(m.body||'',180),createdAt:Number(m.createdAt)||Date.now(),read:!!m.read,claimed:!!m.claimed,attachment};}
function mailboxForSaved(clientId){if(!saves[clientId])return[];if(!Array.isArray(saves[clientId].mailbox))saves[clientId].mailbox=[];saves[clientId].mailbox=saves[clientId].mailbox.map(sanitizeMail).filter(Boolean).slice(-MAX_MAIL);return saves[clientId].mailbox;}
function deliverMail(clientId,msg){if(!clientId)return false;const live=onlinePlayerByClientId(clientId)?.p;const mail=sanitizeMail({...msg,id:msg.id||randomId('mail'),createdAt:Date.now(),read:false,claimed:false});if(!mail)return false;if(live){live.mailbox=Array.isArray(live.mailbox)?live.mailbox:[];live.mailbox.push(mail);if(live.mailbox.length>MAX_MAIL)live.mailbox.splice(0,live.mailbox.length-MAX_MAIL);savePlayer(live);io.to(live.id).emit('systemMessage',`새 우편: ${mail.title}`);}else{if(!saves[clientId])return false;const box=mailboxForSaved(clientId);box.push(mail);if(box.length>MAX_MAIL)box.splice(0,box.length-MAX_MAIL);queueSave();}return true;}
function findClientIdByName(name){const target=cleanText(name,12);if(!target)return null;for(const world of worlds.values())for(const q of world.players.values())if(q.name===target)return q.clientId;for(const[cid,data]of Object.entries(saves))if(data?.name===target)return cid;return null;}
function marketListingFee(price,durationHours){const pct=durationHours<=1?.01:durationHours<=6?.015:.02;return Math.max(5,Math.round(price*pct));}
function marketListingView(p){const now=Date.now();return market.listings.filter(x=>x.expiresAt>now).slice(0,MAX_AUCTION_LISTINGS).map(x=>({id:x.id,sellerName:x.sellerName,sellerClientId:x.sellerClientId,item:x.item,price:x.price,createdAt:x.createdAt,expiresAt:x.expiresAt,mine:x.sellerClientId===p.clientId}));}
function marketPriceGuide(){const rows={};for(const h of market.history.slice(-120)){const key=`${h.item?.slot||'item'}:${h.item?.rarity||'common'}`;const r=rows[key]||(rows[key]={sum:0,count:0});r.sum+=Number(h.price)||0;r.count++;}return Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,{avg:v.count?Math.round(v.sum/v.count):0,count:v.count}]));}
function mailboxView(p){return (p.mailbox||[]).slice().sort((a,b)=>b.createdAt-a.createdAt).map(m=>({...m,attachment:{gold:m.attachment?.gold||0,item:m.attachment?.item||null}}));}
function processMarketExpiry(now=Date.now()){let changed=false;const keep=[];for(const listing of market.listings){if(listing.expiresAt>now){keep.push(listing);continue;}changed=true;deliverMail(listing.sellerClientId,{from:'에테르 경매장',title:'경매 만료',body:`${listing.item.name} 판매 기간이 종료되어 반환합니다.`,attachment:{gold:0,item:listing.item}});}if(changed){market.listings=keep;queueMarketSave();}}


function lifeXpNeeded(level){return Math.round(90+level*55+Math.pow(level,1.25)*8);}
function defaultLifeSkills(saved){const out={};for(const id of Object.keys(LIFE_SKILL_DEFS)){const row=saved?.[id]||{};out[id]={level:Math.max(1,Math.min(50,Number(row.level)||1)),xp:Math.max(0,Number(row.xp)||0)};}return out;}
function awardLifeXp(p,skill,amount){const row=p.lifeSkills?.[skill];if(!row)return;row.xp+=Math.max(1,Math.round(amount));let leveled=false;while(row.level<50&&row.xp>=lifeXpNeeded(row.level)){row.xp-=lifeXpNeeded(row.level);row.level++;leveled=true;io.to(p.id).emit('systemMessage',`${LIFE_SKILL_DEFS[skill].name} Lv.${row.level} 달성!`);if(row.level===5)progressQuest(p,'lifeLevel');if(row.level===10)progressQuest(p,'lifeLevel10');}if(leveled)savePlayer(p);}
function lifeNodeView(world,p,now=Date.now()){if(p.zone!=='field')return[];return LIFE_NODE_DEFS.map(n=>{const st=world.lifeNodes.get(n.id)||{availableAt:0};return{...n,available:now>=st.availableAt,remaining:Math.max(0,st.availableAt-now)};});}
function nearestLifeNode(world,p,max=95){let best=null,bestD=max*max;for(const n of LIFE_NODE_DEFS){const d=(p.x-n.x)**2+(p.y-n.y)**2;if(d<bestD){best=n;bestD=d;}}return best;}
function gatherLifeNode(world,p,node){if(!node||p.zone!=='field')return false;const st=world.lifeNodes.get(node.id)||{availableAt:0},now=Date.now();if(now<st.availableAt){io.to(p.id).emit('systemMessage',`${node.name}은 아직 다시 채집할 수 없습니다.`);return true;}const row=p.lifeSkills?.[node.skill];if(!row||row.level<node.req){io.to(p.id).emit('systemMessage',`${node.name}: ${LIFE_SKILL_DEFS[node.skill].name} Lv.${node.req} 필요`);return true;}const bonus=Math.floor(row.level/10),count=1+Math.floor(Math.random()*2)+(Math.random()<.12+row.level*.008?1+bonus:0);addMaterial(p,node.mat,count);awardLifeXp(p,node.skill,28+node.req*5);st.availableAt=now+(node.skill==='fishing'?17000:12000);world.lifeNodes.set(node.id,st);progressQuest(p,'lifeGather');savePlayer(p);io.to(p.id).emit('systemMessage',`${node.name} 채집 성공: ${materialName(node.mat)} +${count}`);return true;}
function lifeCraft(p,recipeId){const r=LIFE_RECIPES[recipeId];if(!r)return;const skill=p.lifeSkills?.[r.profession];if(!skill||skill.level<r.req)return io.to(p.id).emit('systemMessage',`${LIFE_SKILL_DEFS[r.profession].name} Lv.${r.req} 필요`);if(p.gold<r.cost)return io.to(p.id).emit('systemMessage',`제작 비용 ${r.cost}G가 부족합니다.`);if(!canAffordMaterials(p,r.mats))return io.to(p.id).emit('systemMessage','생활 제작 재료가 부족합니다.');if(r.result.kind==='equipment'&&p.inventory.length>=MAX_INVENTORY)return io.to(p.id).emit('systemMessage','인벤토리가 가득 찼습니다.');p.gold-=r.cost;spendMaterials(p,r.mats);if(r.result.kind==='potion')p.potions=Math.min(99,p.potions+r.result.count);else if(r.result.kind==='gold')p.gold+=r.result.count;else if(r.result.kind==='material')addMaterial(p,r.result.id,r.result.count);else if(r.result.kind==='equipment'){const item=generateEquipment(Math.max(1,p.level),r.result.rarity,p.classId,r.result.slot);item.name=r.name;addItem(p,item);}awardLifeXp(p,r.profession,55+r.req*10);progressQuest(p,'lifeCraft');savePlayer(p);io.to(p.id).emit('systemMessage',`생활 제작 완료: ${r.name}`);}
function restoreMaterial(clientId,materialId,count){const live=onlinePlayerByClientId(clientId)?.p;if(live){addMaterial(live,materialId,count);savePlayer(live);return;}if(saves[clientId]){saves[clientId].materials=saves[clientId].materials||{};saves[clientId].materials[materialId]=(saves[clientId].materials[materialId]||0)+count;queueSave();}}
function materialListingView(p){const now=Date.now();return (market.materialListings||[]).filter(x=>x.expiresAt>now).slice(0,MAX_AUCTION_LISTINGS).map(x=>({...x,name:materialName(x.materialId),mine:x.sellerClientId===p.clientId}));}
function materialPriceGuide(){const rows={};for(const h of (market.materialHistory||[]).slice(-160)){const r=rows[h.materialId]||(rows[h.materialId]={sum:0,count:0,qty:0});r.sum+=Number(h.price)||0;r.count++;r.qty+=Number(h.count)||0;}return Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,{avgUnit:v.qty?Math.round(v.sum/v.qty):0,count:v.count,qty:v.qty}]));}
function processMaterialMarketExpiry(now=Date.now()){let changed=false,keep=[];for(const x of market.materialListings||[]){if(x.expiresAt>now){keep.push(x);continue;}changed=true;restoreMaterial(x.sellerClientId,x.materialId,x.count);}if(changed){market.materialListings=keep;queueMarketSave();}}
function defaultAppearance(saved){
  const a=saved||{},safe=(arr,v,def)=>arr.includes(v)?v:def;
  return{gender:safe(APPEARANCE_OPTIONS.genders,a.gender,'male'),hairstyle:safe(APPEARANCE_OPTIONS.hairstyles,a.hairstyle,'short'),face:safe(APPEARANCE_OPTIONS.faces,a.face,'calm'),skinColor:safe(APPEARANCE_OPTIONS.skinColors,a.skinColor,APPEARANCE_OPTIONS.skinColors[0]),hairColor:safe(APPEARANCE_OPTIONS.hairColors,a.hairColor,APPEARANCE_OPTIONS.hairColors[0])};
}
function defaultCosmetics(saved){const starter=['adventurer','classicWeapon'];const out=new Set(starter);for(const id of Array.isArray(saved)?saved:[])if(COSMETIC_DEFS[id])out.add(id);return out;}
function defaultCosmeticLoadout(saved,unlocked){const out={costume:'adventurer',weaponSkin:'classicWeapon',wings:null,aura:null};for(const slot of COSMETIC_SLOTS){const id=saved?.[slot];if(id&&COSMETIC_DEFS[id]?.slot===slot&&unlocked.has(id))out[slot]=id;}return out;}
function defaultDyes(saved){const valid=c=>APPEARANCE_OPTIONS.dyeColors.includes(c);return{costume:valid(saved?.costume)?saved.costume:null,weapon:valid(saved?.weapon)?saved.weapon:null};}
function cosmeticVisual(p){return{appearance:p.appearance,loadout:p.cosmeticLoadout,dyes:p.dyes};}
function nearStylist(p){return serviceNear(p,'stylist',190);}
function savePlayer(p){if(!p.clientId)return;checkAchievements(p);saves[p.clientId]={name:p.name,classId:p.classId,advancedClass:p.advancedClass,level:p.level,xp:p.xp,gold:p.gold,kills:p.kills,statPoints:p.statPoints,upgrades:p.upgrades,potions:p.potions,questStage:p.questStage,questProgress:p.questProgress,inventory:p.inventory,equipment:p.equipment,warehouse:p.warehouse,skillPoints:p.skillPoints,skillTree:p.skillTree,activeSkills:p.activeSkills,materials:p.materials,openedChests:Array.from(p.openedChests||[]),friends:Array.from(p.friends||[]),guildId:p.guildId||null,mailbox:(p.mailbox||[]).slice(-MAX_MAIL),lifeSkills:p.lifeSkills,pets:p.pets,activePetId:p.activePetId||null,mounts:p.mounts||[],activeMountId:p.activeMountId||null,appearance:p.appearance,cosmeticsUnlocked:Array.from(p.cosmeticsUnlocked||[]),cosmeticLoadout:p.cosmeticLoadout,dyes:p.dyes,masteryLevel:p.masteryLevel||0,masteryXp:p.masteryXp||0,masteryPoints:p.masteryPoints||0,mastery:p.mastery,towerBest:p.towerBest||0,towerRuns:p.towerRuns||0,weeklyRaidClearKey:p.weeklyRaidClearKey||null,weeklyRaidWins:p.weeklyRaidWins||0,nightmareClears:p.nightmareClears||0,hellClears:p.hellClears||0,achievements:Array.from(p.achievements||[]),titles:Array.from(p.titles||[]),equippedTitle:p.equippedTitle||'rookie',season:p.season,tutorialStage:p.tutorialStage||0,tutorialProgress:p.tutorialProgress||0,storyFlags:p.storyFlags||{},regionStories:p.regionStories||{},discoveries:Array.from(p.discoveries||[]),treasures:Array.from(p.treasures||[]),ultimateGauge:Math.round(Math.max(0,Math.min(100,p.ultimateGauge||0))*10)/10,ultimatePoints:Math.max(0,Math.floor(p.ultimatePoints||0)),ultimateTree:p.ultimateTree||defaultUltimateTree(),lastServerId:p.serverId||p.worldCode||'LUNA-1'};queueSave();}
function playerFromSave(socket,payload,code){
  const clientId=cleanClientId(payload?.clientId),saved=clientId?saves[clientId]:null,requested=CLASS_DEFS[payload?.classId]?payload.classId:'warrior',classId=saved&&CLASS_DEFS[saved.classId]?saved.classId:requested;
  const tree={};for(const n of SKILL_TREES[classId])tree[n.id]=Math.max(0,Math.min(n.max,Number(saved?.skillTree?.[n.id])||0));
  const inventory=Array.isArray(saved?.inventory)?saved.inventory.map(sanitizeSavedItem).filter(Boolean).slice(0,MAX_INVENTORY):[],warehouse=Array.isArray(saved?.warehouse)?saved.warehouse.map(sanitizeSavedItem).filter(Boolean).slice(0,MAX_WAREHOUSE):[];
  const equipment={weapon:null,armor:null,boots:null,ring:null};for(const slot of Object.keys(equipment))equipment[slot]=sanitizeSavedItem(saved?.equipment?.[slot]);
  const advancedClass=ADVANCED_CLASSES[saved?.advancedClass]?.base===classId?saved.advancedClass:null,materials={};for(const id of Object.keys(MATERIAL_DEFS))materials[id]=Math.max(0,Math.floor(Number(saved?.materials?.[id])||0));const mailbox=Array.isArray(saved?.mailbox)?saved.mailbox.map(sanitizeMail).filter(Boolean).slice(-MAX_MAIL):[];
  const lifeSkills=defaultLifeSkills(saved?.lifeSkills);const appearance=defaultAppearance(saved?.appearance),cosmeticsUnlocked=defaultCosmetics(saved?.cosmeticsUnlocked),cosmeticLoadout=defaultCosmeticLoadout(saved?.cosmeticLoadout,cosmeticsUnlocked),dyes=defaultDyes(saved?.dyes);let pets=Array.isArray(saved?.pets)?saved.pets.map(sanitizePet).filter(Boolean).slice(0,20):[];if(!pets.length)pets=[{id:randomId('pet'),type:'sproutSpirit',name:PET_DEFS.sproutSpirit.name,level:1,xp:0}];const activePetId=pets.some(x=>x.id===saved?.activePetId)?saved.activePetId:pets[0].id;const mounts=Array.isArray(saved?.mounts)?saved.mounts.filter(id=>MOUNT_DEFS[id]).slice(0,12):[];const activeMountId=mounts.includes(saved?.activeMountId)?saved.activeMountId:(mounts[0]||null);const pos=spawnPointForZone('field');const p={id:socket.id,clientId,worldCode:code,name:saved?.name||cleanText(payload?.name,12)||`용사${Math.floor(Math.random()*900+100)}`,classId,advancedClass,accountId:socket.data.accountId||null,serverId:shardById(payload?.serverId)?.id||code,zone:'field',x:pos.x,y:pos.y,facing:'down',hp:1,maxHp:1,level:Math.max(1,Math.min(99,Number(saved?.level)||1)),xp:Math.max(0,Number(saved?.xp)||0),gold:Number.isFinite(Number(saved?.gold))?Math.max(0,Number(saved.gold)):500,kills:Math.max(0,Number(saved?.kills)||0),statPoints:Math.max(0,Number(saved?.statPoints)||0),upgrades:{str:Number(saved?.upgrades?.str)||0,vit:Number(saved?.upgrades?.vit)||0,agi:Number(saved?.upgrades?.agi)||0,luck:Number(saved?.upgrades?.luck)||0},potions:Number.isFinite(Number(saved?.potions))?Math.max(0,Math.min(99,Number(saved.potions))):2,questStage:Math.max(0,Math.min(QUESTS.length,Number(saved?.questStage)||0)),questProgress:Math.max(0,Number(saved?.questProgress)||0),inventory,equipment,warehouse,skillPoints:Number.isFinite(Number(saved?.skillPoints))?Math.max(0,Number(saved.skillPoints)):1,skillTree:tree,materials,openedChests:new Set(Array.isArray(saved?.openedChests)?saved.openedChests.filter(id=>WORLD_CHESTS.some(c=>c.id===id)):[]),friends:new Set(Array.isArray(saved?.friends)?saved.friends.filter(x=>typeof x==='string').slice(0,100):[]),guildId:typeof saved?.guildId==='string'&&guilds[saved.guildId]?saved.guildId:null,mailbox,lifeSkills,pets,activePetId,mounts,activeMountId,appearance,cosmeticsUnlocked,cosmeticLoadout,dyes,masteryLevel:Math.max(0,Math.min(999,Number(saved?.masteryLevel)||0)),masteryXp:Math.max(0,Number(saved?.masteryXp)||0),masteryPoints:Math.max(0,Number(saved?.masteryPoints)||0),mastery:defaultMastery(saved?.mastery),towerBest:Math.max(0,Number(saved?.towerBest)||0),towerRuns:Math.max(0,Number(saved?.towerRuns)||0),weeklyRaidClearKey:typeof saved?.weeklyRaidClearKey==='string'?saved.weeklyRaidClearKey:null,weeklyRaidWins:Math.max(0,Number(saved?.weeklyRaidWins)||0),nightmareClears:Math.max(0,Number(saved?.nightmareClears)||0),hellClears:Math.max(0,Number(saved?.hellClears)||0),achievements:new Set(Array.isArray(saved?.achievements)?saved.achievements.filter(id=>ACHIEVEMENT_DEFS[id]):[]),titles:new Set(['rookie',...(Array.isArray(saved?.titles)?saved.titles.filter(id=>TITLE_DEFS[id]):[])]),equippedTitle:TITLE_DEFS[saved?.equippedTitle]?saved.equippedTitle:'rookie',season:normalizeSeason(saved?.season),tutorialStage:Math.max(0,Math.min(FIRST_HOUR_STEPS.length,Number(saved?.tutorialStage)||0)),tutorialProgress:Math.max(0,Number(saved?.tutorialProgress)||0),storyFlags:(saved?.storyFlags&&typeof saved.storyFlags==='object')?{...saved.storyFlags}:{},regionStories:defaultRegionStories(saved?.regionStories),discoveries:new Set(Array.isArray(saved?.discoveries)?saved.discoveries.filter(id=>DISCOVERY_POINTS.some(d=>d.id===id)):[]),treasures:new Set(Array.isArray(saved?.treasures)?saved.treasures.filter(id=>TREASURE_CATALOG.some(t=>t.id===id)):[]),lastDiscoveryCheck:0,tutorialLastX:pos.x,tutorialLastY:pos.y,returnPoint:null,lastInteriorAction:0,mounted:false,petLastAttack:0,petLastHeal:0,partyId:null,tradeId:null,matchKey:null,attack:1,defense:0,speed:1,crit:0,input:{up:false,down:false,left:false,right:false},lastAttack:0,attackingUntil:0,lastSkill:0,skillUntil:0,lastDash:0,dashUntil:0,invulnerableUntil:0,guardUntil:0,comboStep:0,lastComboAt:0,actionLockUntil:0,statuses:{},skillCooldowns:{},ultimateGauge:Math.max(0,Math.min(100,Number(saved?.ultimateGauge)||0)),ultimatePoints:Number.isFinite(Number(saved?.ultimatePoints))?Math.max(0,Math.floor(Number(saved.ultimatePoints))):Math.floor(Math.max(1,Math.min(99,Number(saved?.level)||1))/10),ultimateTree:defaultUltimateTree(saved?.ultimateTree),lastUltimate:0,ultimateUntil:0,ultimateId:null,ultimateChargingLockedUntil:0,lastUltimateGaugeFx:0};
  p.activeSkills=sanitizeActiveSkills(p,saved?.activeSkills);if(p.advancedClass){const adv=ADVANCED_CLASSES[p.advancedClass];for(const id of adv.skills)if(!p.activeSkills.includes(id)){const idx=p.activeSkills.findIndex(x=>!x);if(idx>=0)p.activeSkills[idx]=id;}}
  refreshStats(p,true);return p;
}

function currentQuest(p){return QUESTS[p.questStage]||null;}
function questView(p){const q=currentQuest(p);return q?{title:q.title,text:q.text,progress:p.questProgress,goal:q.goal,rewardGold:q.rewardGold,rewardStat:q.rewardStat,rewardSkill:q.rewardSkill,done:false}:{title:'모험가의 전설',text:'모든 메인 퀘스트 완료',progress:1,goal:1,done:true};}
function progressQuest(p,event,data={}){progressFirstHour(p,event,data);const q=currentQuest(p);if(!q||q.event!==event)return;if(event==='kill'&&q.target!==data.target)return;if(event==='equipRarity'&&RARITY_ORDER[data.rarity??'common']<RARITY_ORDER[q.rarity])return;if(event==='dungeonType'&&q.target!==data.type)return;if(event==='dungeonDifficulty'&&q.target!==data.difficulty)return;p.questProgress++;if(p.questProgress>=q.goal){p.gold+=q.rewardGold;p.statPoints+=q.rewardStat;p.skillPoints+=q.rewardSkill;p.questStage++;p.questProgress=0;io.to(p.id).emit('systemMessage',`퀘스트 완료: ${q.title} · ${q.rewardGold}G / 스탯 +${q.rewardStat} / 스킬 +${q.rewardSkill}`);}savePlayer(p);if(p.questProgress===0)syncPassiveQuest(p);}
function syncPassiveQuest(p){const q=currentQuest(p);if(!q)return;if(q.event==='advanceClass'&&p.advancedClass)return progressQuest(p,'advanceClass');if(q.event==='equip'&&Object.values(p.equipment||{}).some(Boolean))return progressQuest(p,'equip');if(q.event==='party'&&p.partyId)return progressQuest(p,'party');if(q.event==='equipRarity'){const best=Object.values(p.equipment||{}).filter(Boolean).sort((a,b)=>RARITY_ORDER[b.rarity]-RARITY_ORDER[a.rarity])[0];if(best&&RARITY_ORDER[best.rarity]>=RARITY_ORDER[q.rarity])return progressQuest(p,'equipRarity',{rarity:best.rarity});}if(q.event==='skillSpend'){const total=Object.values(p.skillTree||{}).reduce((a,b)=>a+(Number(b)||0),0);while(currentQuest(p)?.event==='skillSpend'&&p.questProgress<Math.min(q.goal,total))progressQuest(p,'skillSpend');}if(q.event==='setEquip'){const counts={};for(const it of Object.values(p.equipment||{}))if(it?.setId)counts[it.setId]=(counts[it.setId]||0)+1;const best=Math.max(0,...Object.values(counts));while(currentQuest(p)?.event==='setEquip'&&p.questProgress<Math.min(q.goal,best))progressQuest(p,'setEquip');}if(q.event==='lifeLevel'&&Object.values(p.lifeSkills||{}).some(x=>x.level>=5))return progressQuest(p,'lifeLevel');if(q.event==='lifeLevel10'&&Object.values(p.lifeSkills||{}).some(x=>x.level>=10))return progressQuest(p,'lifeLevel10');if(q.event==='petSummon'&&activePet(p))return progressQuest(p,'petSummon');if(q.event==='petLevel'&&activePet(p)?.level>=5)return progressQuest(p,'petLevel');if(q.event==='collectMount'&&(p.mounts||[]).length)return progressQuest(p,'collectMount');}
function awardXp(p,amount){let gain=Math.max(0,Math.floor(amount));if(p.level<MAX_LEVEL){p.xp+=gain;while(p.xp>=xpNeeded(p.level)&&p.level<MAX_LEVEL){p.xp-=xpNeeded(p.level);p.level++;p.statPoints+=2;p.skillPoints++;if(p.level%10===0){p.ultimatePoints=(p.ultimatePoints||0)+1;io.to(p.id).emit('systemMessage',`Lv.${p.level} 궁극기 포인트 +1`);}refreshStats(p,true);io.to(p.worldCode).emit('systemMessage',`${p.name} 님이 Lv.${p.level} 달성! 스탯 +2 / 스킬 +1`);}if(p.level>=MAX_LEVEL&&p.xp>0){const overflow=p.xp;p.xp=0;addMasteryXp(p,overflow);}}else addMasteryXp(p,gain);checkAchievements(p);savePlayer(p);}

function createWorld(code){const world={code,players:new Map(),monsters:new Map(),drops:new Map(),parties:new Map(),dungeons:new Map(),explorations:new Map(),trades:new Map(),guildRaids:new Map(),towers:new Map(),weeklyRaid:null,matchQueues:new Map(),pendingPatterns:[],monsterSeq:1,dropSeq:1,lastStateAt:0,shopStock:[],shopRestockAt:0,createdAt:Date.now(),activeFieldEvent:null,nextFieldEventAt:Date.now()+15000,livingNpcs:createLivingNpcs(),nextNpcBanterAt:Date.now()+9000,regionalIncident:null,nextRegionalIncidentAt:Date.now()+45000,lifeNodes:new Map(LIFE_NODE_DEFS.map(n=>[n.id,{availableAt:0}])),fieldGates:Object.fromEntries(FIELD_GATES.map(g=>[g.id,{activated:new Set(),openUntil:0}]))};
  const spawnPack=(type,count)=>{for(let i=0;i<count;i++)spawnMonster(world,type,'field');};
  spawnPack('slime',10);spawnMonster(world,'meadowGuardian','field',{x:1710,y:1450});spawnPack('wolf',8);spawnPack('goblin',7);spawnPack('orc',6);spawnPack('golem',2);spawnPack('iceWolf',14);spawnPack('iceGolem',8);spawnPack('scorpion',13);spawnPack('desertRaider',10);spawnPack('ruinSentinel',12);spawnPack('lavaBeast',14);
  spawnMonster(world,'frostMammoth','field',{x:5550,y:1000});spawnMonster(world,'sandWyrm','field',{x:2050,y:3420});spawnMonster(world,'ruinColossus','field',{x:3980,y:3540});spawnMonster(world,'volcanoWyrm','field',{x:5550,y:3680});
  refreshShop(world);worlds.set(code,world);return world;}
function spawnMonster(world,type,zone='field',pos=null){const cfg=MONSTER_DEFS[type]||MONSTER_DEFS.slime,id=`m${world.monsterSeq++}`;if(!pos){if(zone==='field')pos=fieldRandomSpawn(type);else if(zone==='raid')pos={x:1330,y:550};else pos={x:500+Math.random()*1100,y:170+Math.random()*760};}const m={id,type,zone,x:pos.x,y:pos.y,homeX:pos.x,homeY:pos.y,hp:cfg.hp,maxHp:cfg.hp,attack:cfg.attack,speed:cfg.speed,xp:cfg.xp,gold:cfg.gold,radius:cfg.radius,level:cfg.level,lastAttack:0,respawnAt:0,damageBy:{},phase:1,lastPattern:0,statuses:{},baseMaxHp:cfg.hp,baseAttack:cfg.attack,baseSpeed:cfg.speed,eventId:pos?.eventId||null,breakGauge:0,breakMax:cfg.boss?Math.max(120,Math.round(Math.sqrt(cfg.hp)*11+cfg.level*12)):0,brokenUntil:0,lastBreakHit:0};world.monsters.set(id,m);return m;}
function startFieldEvent(world){
  const defs=[
    {region:'forest',name:'고대 수림의 몬스터 습격',type:'goblin',boss:'golem',x:2900,y:1450},
    {region:'snow',name:'백은 설원의 서리 폭주',type:'iceWolf',boss:'iceGolem',x:5050,y:1350},
    {region:'desert',name:'황금 사막 약탈단',type:'desertRaider',boss:'sandWyrm',x:1850,y:3500},
    {region:'ruins',name:'망각의 폐허 수호병 기동',type:'ruinSentinel',boss:'ruinColossus',x:3450,y:3000},
    {region:'volcano',name:'홍염 화산 용암 폭주',type:'lavaBeast',boss:'volcanoWyrm',x:5250,y:2700}
  ];
  const def=defs[Math.floor(Math.random()*defs.length)],id=randomId('evt'),ids=[];
  for(let i=0;i<7;i++){const angle=i/7*Math.PI*2,r=100+Math.random()*120,m=spawnMonster(world,def.type,'field',{x:def.x+Math.cos(angle)*r,y:def.y+Math.sin(angle)*r,eventId:id});ids.push(m.id);}
  const boss=spawnMonster(world,def.boss,'field',{x:def.x,y:def.y,eventId:id});ids.push(boss.id);
  world.activeFieldEvent={id,name:def.name,region:def.region,x:def.x,y:def.y,monsterIds:ids,startedAt:Date.now(),endsAt:Date.now()+120000};
  io.to(world.code).emit('systemMessage',`필드 이벤트 발생: ${def.name}! 월드맵의 황금 표식을 확인하세요.`);
}
function finishFieldEvent(world,success){const ev=world.activeFieldEvent;if(!ev)return;if(success){for(const p of world.players.values()){if(p.zone!=='field')continue;const r=regionAt(p.x,p.y);if(r.id!==ev.region)continue;p.gold+=500;awardXp(p,350);rewardEquipment(p,Math.max(5,p.level),.35);io.to(p.id).emit('systemMessage',`필드 이벤트 완료! 500G + 경험치 + 장비 보상`);savePlayer(p);}io.to(world.code).emit('systemMessage',`필드 이벤트 완료: ${ev.name}`);}else io.to(world.code).emit('systemMessage',`필드 이벤트 종료: ${ev.name}`);for(const id of ev.monsterIds)world.monsters.delete(id);world.activeFieldEvent=null;world.nextFieldEventAt=Date.now()+90000;}
function updateFieldEvent(world,now){if(!world.activeFieldEvent){if(world.regionalIncident){if(now>=world.nextFieldEventAt)world.nextFieldEventAt=now+30000;return;}if(now>=world.nextFieldEventAt)startFieldEvent(world);return;}const ev=world.activeFieldEvent;if(now>=ev.endsAt)return finishFieldEvent(world,false);const alive=ev.monsterIds.some(id=>{const m=world.monsters.get(id);return m&&m.hp>0;});if(!alive)finishFieldEvent(world,true);}
function chestViewFor(p){return WORLD_CHESTS.filter(c=>!p.openedChests?.has(c.id)).map(c=>({...c,name:'숨겨진 보물상자'}));}
function refreshShop(world){const stock=[];for(let i=0;i<8;i++){const level=1+Math.floor(Math.random()*12),rarity=rarityRoll(.12),classId=Object.keys(CLASS_DEFS)[i%Object.keys(CLASS_DEFS).length],item=generateEquipment(level,rarity,classId);stock.push({stockId:randomId('stock'),item,cost:Math.round(item.price*BALANCE_PROFILE.loot.shopMarkup)});}world.shopStock=stock;world.shopRestockAt=Date.now()+120000;}
function spawnDrop(world,zone,x,y,kind='potion',item=null,ownerId=null){const id=`d${world.dropSeq++}`;world.drops.set(id,{id,zone,kind,item,ownerId,x,y,expiresAt:Date.now()+45000});}
function damageRoll(p,mult=1){const crit=Math.random()<p.crit,s=skillModifiers(p),amount=Math.max(1,Math.round(p.attack*mult*s.basicMul*(crit?1.75:1)));return{amount,crit};}
function skillDamageRoll(p,mult=1){const crit=Math.random()<p.crit,s=skillModifiers(p),amount=Math.max(1,Math.round(p.attack*mult*s.skillMul*(crit?1.75:1)));return{amount,crit};}
const BASIC_COMBO={warrior:[1,1.12,1.45],archer:[1,1.08,1.24],mage:[1,1.10,1.30],rogue:[1.05,1.16,1.38],cleric:[1,1.08,1.32],spear:[1,1.14,1.52]};
function nextComboStep(p,now,c){const window=Math.max(950,c.basicCd*2.35);p.comboStep=now-(p.lastComboAt||0)<=window?((p.comboStep||0)%3)+1:1;p.lastComboAt=now;return p.comboStep;}
function comboMultiplier(p){return(BASIC_COMBO[p.classId]||BASIC_COMBO.warrior)[Math.max(0,(p.comboStep||1)-1)]||1;}
function pushMonster(world,p,m,distance){if(!m||m.hp<=0)return;const dx=m.x-p.x,dy=m.y-p.y,len=Math.hypot(dx,dy)||1,zc=zoneConfig(m.zone,world);m.x=clamp(m.x+dx/len*distance,m.radius,zc.width-m.radius);m.y=clamp(m.y+dy/len*distance,m.radius,zc.height-m.radius);m.staggerUntil=Date.now()+180;}
function activeMonsters(world,p){return Array.from(world.monsters.values()).filter(m=>m.zone===p.zone&&m.hp>0);}
function meleeTargets(world,p,range=70,offset=48){const[dx,dy]=dirVector(p.facing),tx=p.x+dx*offset,ty=p.y+dy*offset;return{targets:activeMonsters(world,p).filter(m=>(m.x-tx)**2+(m.y-ty)**2<=range**2),tx,ty};}
function lineTargets(world,p,range=330,width=30){const[dx,dy]=dirVector(p.facing),list=[];for(const m of activeMonsters(world,p)){const rx=m.x-p.x,ry=m.y-p.y,proj=rx*dx+ry*dy,perp=Math.abs(rx*dy-ry*dx);if(proj>0&&proj<=range&&perp<=width+m.radius*.4)list.push({m,proj});}list.sort((a,b)=>a.proj-b.proj);return{targets:list.map(v=>v.m),x2:p.x+dx*range,y2:p.y+dy*range,dx,dy,assisted:false};}
// v8-13: 모든 전투 직업에 서버 권한 소프트 타겟 보정을 적용한다.
// 뒤쪽 적을 자동으로 꺾어 맞히지 않고, 현재 바라보는 전방 부채꼴 안에서만 미세 보정한다.
function assistConeForClass(classId,mode='line'){
  if(classId==='warrior')return mode==='melee'?68:62;
  if(classId==='rogue')return mode==='melee'?72:66;
  if(classId==='mage')return 58;
  if(classId==='cleric')return 60;
  if(classId==='spear')return mode==='melee'?64:60;
  return 46;
}
function assistedLineTargets(world,p,range=430,width=48,coneDeg=46){
  const [fdx,fdy]=dirVector(p.facing),cone=Math.cos(coneDeg*Math.PI/180);let best=null;
  for(const m of activeMonsters(world,p)){
    const rx=m.x-p.x,ry=m.y-p.y,dist=Math.hypot(rx,ry);if(dist<=1||dist>range+m.radius)continue;
    const nx=rx/dist,ny=ry/dist,dot=nx*fdx+ny*fdy;if(dot<cone)continue;
    const angularPenalty=1-dot,score=angularPenalty*620+dist*.34-(m.boss?36:0);
    if(!best||score<best.score)best={m,score,dx:nx,dy:ny};
  }
  const dx=best?.dx??fdx,dy=best?.dy??fdy,list=[];
  for(const m of activeMonsters(world,p)){
    const rx=m.x-p.x,ry=m.y-p.y,proj=rx*dx+ry*dy,perp=Math.abs(rx*dy-ry*dx);
    if(proj>0&&proj<=range+m.radius&&perp<=width+m.radius*.72)list.push({m,proj,perp});
  }
  list.sort((a,b)=>a.proj-b.proj||a.perp-b.perp);
  return{targets:list.map(v=>v.m),x2:p.x+dx*range,y2:p.y+dy*range,dx,dy,assisted:!!best,aimTargetId:best?.m.id||null};
}
function assistedMeleeTargets(world,p,range=72,offset=48,coneDeg=68){
  const reach=range+offset+28,[fdx,fdy]=dirVector(p.facing),cone=Math.cos(coneDeg*Math.PI/180);let best=null;
  for(const m of activeMonsters(world,p)){
    const rx=m.x-p.x,ry=m.y-p.y,dist=Math.hypot(rx,ry);if(dist<=1||dist>reach+m.radius*.45)continue;
    const nx=rx/dist,ny=ry/dist,dot=nx*fdx+ny*fdy;if(dot<cone)continue;
    const score=(1-dot)*340+dist*.72-(m.boss?14:0);if(!best||score<best.score)best={m,score,dx:nx,dy:ny};
  }
  const dx=best?.dx??fdx,dy=best?.dy??fdy,tx=p.x+dx*offset,ty=p.y+dy*offset;
  const targets=activeMonsters(world,p).filter(m=>(m.x-tx)**2+(m.y-ty)**2<=(range+m.radius*.34)**2).sort((a,b)=>dist2({x:tx,y:ty},a)-dist2({x:tx,y:ty},b));
  return{targets,tx,ty,dx,dy,assisted:!!best,aimTargetId:best?.m.id||null};
}
function assistedAreaTarget(world,p,range,radius,coneDeg=58){
  const a=assistedLineTargets(world,p,range+radius,Math.max(52,radius*.42),coneDeg),m=a.targets[0];
  if(!m)return{x:p.x+a.dx*range,y:p.y+a.dy*range,assisted:false,dx:a.dx,dy:a.dy};
  const dx=m.x-p.x,dy=m.y-p.y,d=Math.hypot(dx,dy)||1,travel=Math.min(range,d);
  return{x:p.x+dx/d*travel,y:p.y+dy/d*travel,assisted:true,targetId:m.id,dx:dx/d,dy:dy/d};
}
function assistedBlinkTarget(world,p,range,coneDeg=76){
  const [fdx,fdy]=dirVector(p.facing),cone=Math.cos(coneDeg*Math.PI/180);let best=null;
  for(const m of activeMonsters(world,p)){
    const dx=m.x-p.x,dy=m.y-p.y,d=Math.hypot(dx,dy);if(d<1||d>range+m.radius*.35)continue;const dot=(dx/d)*fdx+(dy/d)*fdy;if(dot<cone)continue;
    const score=(1-dot)*260+d*.58-(m.boss?18:0);if(!best||score<best.score)best={m,score,dx:dx/d,dy:dy/d};
  }
  if(best)return best;
  // 근접 도적이 적 바로 옆에서 방향이 살짝 어긋난 경우만 짧은 안전망을 둔다.
  let fallback=null,bestD=(range*.62)**2;for(const m of activeMonsters(world,p)){const d=dist2(p,m);if(d<bestD){bestD=d;fallback=m;}}
  if(!fallback)return null;const dx=fallback.x-p.x,dy=fallback.y-p.y,d=Math.hypot(dx,dy)||1;return{m:fallback,dx:dx/d,dy:dy/d,score:0};
}
function archerAreaTarget(world,p,range,radius){return assistedAreaTarget(world,p,range,radius,52);}
function rewardEquipment(p,level,rarityBoost=.2,forcedRarity=null){const item=generateEquipment(level,forcedRarity||rarityRoll(rarityBoost),p.classId);if(addItem(p,item))io.to(p.id).emit('systemMessage',`${RARITIES[item.rarity].name} 장비 획득: ${item.name}${item.setId?` · ${SET_DEFS[item.setId].name}`:''}`);else{const gold=Math.round(item.price*.65);p.gold+=gold;io.to(p.id).emit('systemMessage',`인벤토리 가득 참 · 장비를 ${gold}G로 자동 환산`);}}
function completeDungeon(world,m){world.pendingPatterns=world.pendingPatterns.filter(p=>p.zone!==m.zone);const dungeonId=m.zone.slice(8),inst=world.dungeons.get(dungeonId),def=DUNGEON_DEFS[inst?.type]||DUNGEON_DEFS.abyss,diff=DIFFICULTIES[inst?.difficulty]||DIFFICULTIES.normal;if(inst)inst.completed=true;for(const mob of world.monsters.values())if(mob.zone===m.zone){mob.hp=0;mob.respawnAt=Number.MAX_SAFE_INTEGER;}for(const p of world.players.values())if(p.zone===m.zone){const gold=Math.round(def.rewardGold*diff.reward),xp=Math.round(def.rewardXp*diff.reward);p.gold+=gold;awardXp(p,xp);rewardEquipment(p,def.rewardLevel,def.rarityBoost+diff.rarity,Math.random()<(inst?.type==='ember'?.025:.012)+diff.rarity*.055?'legendary':null);const mat=inst?.type==='forest'?'beastFang':inst?.type==='abyss'?'abyssShard':'flameCore';addMaterial(p,mat,2*diff.material);addMaterial(p,'reforgeStone',diff.material);progressQuest(p,'dungeonClear');guildQuestProgress(p,'dungeon',1);progressQuest(p,'dungeonType',{type:inst?.type});progressQuest(p,'dungeonDifficulty',{difficulty:inst?.difficulty});if(inst?.difficulty==='nightmare'){p.nightmareClears=(p.nightmareClears||0)+1;addSeasonXp(p,70);}if(inst?.difficulty==='hell'){p.hellClears=(p.hellClears||0)+1;addSeasonXp(p,130);}tryCompanionReward(p,m.type);io.to(p.id).emit('systemMessage',`${def.name} ${diff.name} 클리어! ${gold}G + 재료/장비 보상`);savePlayer(p);}}
function completeRaid(world,m){for(const[playerId,damage]of Object.entries(m.damageBy||{})){const p=world.players.get(playerId);if(!p||p.zone!=='raid'||damage<=0)continue;const ratio=Math.min(1,damage/m.maxHp),gold=1400+Math.round(1200*ratio);p.gold+=gold;awardXp(p,1200);rewardEquipment(p,18,.8,Math.random()<.16?'legendary':'epic');addMaterial(p,'dragonScale',2+Math.ceil(ratio*3));addMaterial(p,'reforgeStone',2);progressQuest(p,'raidClear');guildQuestProgress(p,'raid',1);tryCompanionReward(p,m.type);io.to(p.id).emit('systemMessage',`레이드 성공! 기여 피해 ${Math.round(damage)} · ${gold}G + 보스 장비`);savePlayer(p);}m.respawnAt=Date.now()+45000;io.to(world.code).emit('systemMessage','홍염룡 이그니스 토벌 성공! 45초 후 다시 등장합니다.');}
function addUltimateGauge(p,amount){
  if(!p||p.hp<=0||Date.now()<(p.ultimateChargingLockedUntil||0))return;const mods=ultimateModifiers(p),gain=Math.max(0,Number(amount)||0)*mods.charge;if(gain<=0)return;
  const before=p.ultimateGauge||0;p.ultimateGauge=Math.max(0,Math.min(100,before+gain));const actual=p.ultimateGauge-before,now=Date.now();
  if(actual>0&&now-(p.lastUltimateGaugeFx||0)>85){p.lastUltimateGaugeFx=now;io.to(p.id).emit('ultimateGaugeGain',{amount:Math.round(actual*10)/10,total:Math.round(p.ultimateGauge*10)/10});}
  if(before<100&&p.ultimateGauge>=100){const u=ultimateForPlayer(p);io.to(p.id).emit('ultimateReady',{id:u.id,name:u.name});}
}
function gainUltimateFromHit(p,m,amount,crit){if(!p||!m)return;const scaled=Math.min(1.6,Math.max(.25,Number(amount||0)/Math.max(1,(p.attack||1)*2.2)));addUltimateGauge(p,1.7+scaled+(crit?1.25:0)+(MONSTER_DEFS[m.type]?.boss?.65:0));}
function bossBreakDamage(world,p,m,amount,scale=1){
  if(!m||!MONSTER_DEFS[m.type]?.boss||m.hp<=0||Date.now()<(m.brokenUntil||0)||!m.breakMax)return 0;const now=Date.now(),uMods=ultimateModifiers(p),ultWindow=now<(p.ultimateBreakWindowUntil||0),ratio=Math.max(.002,Number(amount||0)/Math.max(1,m.maxHp)),raw=m.breakMax*(.045+ratio*1.85)*(scale||1)*(ultWindow?uMods.break:1);const gained=Math.max(1,raw);m.breakGauge=Math.min(m.breakMax,(m.breakGauge||0)+gained);m.lastBreakHit=now;
  if(m.breakGauge>=m.breakMax){m.breakGauge=0;m.brokenUntil=now+4500;m.staggerUntil=Math.max(m.staggerUntil||0,m.brokenUntil);world.pendingPatterns=world.pendingPatterns.filter(x=>x.sourceId!==m.id);emitZone(world,m.zone,'bossBreak',{targetId:m.id,x:m.x,y:m.y,name:MONSTER_DEFS[m.type].name,duration:4500});emitZone(world,m.zone,'systemMessage',`${MONSTER_DEFS[m.type].name} BREAK! 4.5초 동안 그로기 상태입니다.`);}return gained;
}
function castClassUltimate(world,p){
  const def=ultimateForPlayer(p),mods=ultimateModifiers(p),now=Date.now();if(!def||!p||p.hp<=0)return;
  if((p.ultimateGauge||0)<100)return io.to(p.id).emit('systemMessage',`궁극기 게이지가 부족합니다. (${Math.floor(p.ultimateGauge||0)}%)`);
  if(now<(p.actionLockUntil||0)||now<(p.skillUntil||0))return;
  if(p.zone==='field'&&isTown(p.x,p.y))return io.to(p.id).emit('systemMessage','마을 안전 구역에서는 궁극기를 사용할 수 없습니다.');
  if(now-(p.lastUltimate||0)<1300)return;
  const radius=(def.radius||0)*mods.focus,range=(def.range||0)*mods.focus,width=(def.width||0)*mods.focus;let cx=p.x,cy=p.y,targets=[],blinkLock=null;
  if(def.kind==='self')targets=activeMonsters(world,p).filter(m=>dist2(p,m)<=radius**2);
  else if(def.kind==='area'){const a=assistedAreaTarget(world,p,range,radius,assistConeForClass(p.classId,'area'));cx=a.x;cy=a.y;targets=activeMonsters(world,p).filter(m=>(m.x-cx)**2+(m.y-cy)**2<=(radius+m.radius*.22)**2);}
  else if(def.kind==='line'){const a=assistedLineTargets(world,p,range,width,Math.max(32,assistConeForClass(p.classId,'line')-8));cx=a.x2;cy=a.y2;targets=a.targets.slice(0,def.maxHits||99);}
  else if(def.kind==='blinkArea'){blinkLock=assistedBlinkTarget(world,p,range,82);if(!blinkLock)return io.to(p.id).emit('systemMessage',`${def.name} 범위 안에 적이 없습니다.`);cx=blinkLock.m.x;cy=blinkLock.m.y;targets=activeMonsters(world,p).filter(m=>(m.x-cx)**2+(m.y-cy)**2<=(radius+m.radius*.22)**2);}
  if(!targets.length)return io.to(p.id).emit('systemMessage',`${def.name} 공격 범위 안에 적이 없습니다.`);
  p.ultimateGauge=0;p.lastUltimate=now;p.ultimateChargingLockedUntil=now+3200;p.ultimateUntil=now+1450;p.ultimateId=def.id;p.skillUntil=now+1260;p.actionLockUntil=now+860;p.comboStep=0;p.invulnerableUntil=Math.max(p.invulnerableUntil||0,now+1100);p.ultimateBreakWindowUntil=now+1500;
  if(blinkLock){const zc=zoneConfig(p.zone,world);p.x=clamp(blinkLock.m.x-blinkLock.dx*42,PLAYER_RADIUS,zc.width-PLAYER_RADIUS);p.y=clamp(blinkLock.m.y-blinkLock.dy*42,PLAYER_RADIUS,zc.height-PLAYER_RADIUS);}
  for(const m of targets){for(const mult0 of def.mults){if(m.hp<=0)break;let mult=mult0*mods.damage;if(def.executeThreshold&&m.hp/m.maxHp<def.executeThreshold)mult*=def.executeMult||1.3;const d=skillDamageRoll(p,mult);hitMonster(world,p,m,d.amount,d.crit,now);bossBreakDamage(world,p,m,d.amount,def.breakMul||1);}
    if(m.hp>0&&def.status)applyMonsterStatus(p,m,{...def.status,duration:Math.round(def.status.duration*mods.focus)});if(m.hp>0&&def.extraStatus)applyMonsterStatus(p,m,{...def.extraStatus,duration:Math.round(def.extraStatus.duration*mods.focus)});if(m.hp>0&&p.classId==='warrior')pushMonster(world,p,m,74);}
  if(def.guardMs)p.guardUntil=Math.max(p.guardUntil||0,now+Math.round(def.guardMs*mods.focus));if(def.healPct)p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*def.healPct));
  emitZone(world,p.zone,'ultimateFx',{ultimateId:def.id,name:def.name,desc:def.desc,color:def.color,classId:p.classId,advancedClass:p.advancedClass||null,sourceId:p.id,x:p.x,y:p.y,x2:cx,y2:cy,radius:radius||Math.max(80,width),targetCount:targets.length});
  setTimeout(()=>{const w=worlds.get(p.worldCode),live=w?.players.get(p.id);if(!w||!live)return;emitZone(w,live.zone,'ultimateImpactFx',{ultimateId:def.id,name:def.name,color:def.color,classId:live.classId,advancedClass:live.advancedClass||null,sourceId:live.id,x:cx,y:cy,radius:radius||Math.max(80,width)});},280);
  savePlayer(p);
}
function hitMonster(world,p,m,amount,crit,now){if(!m||m.hp<=0)return false;const boss=!!MONSTER_DEFS[m.type]?.boss,broken=boss&&now<(m.brokenUntil||0);if(broken)amount=Math.max(1,Math.round(amount*1.25));m.hp=Math.max(0,m.hp-amount);gainUltimateFromHit(p,m,amount,crit);if(boss)bossBreakDamage(world,p,m,amount,now<(p.ultimateBreakWindowUntil||0)?.40:1);if(m.type==='raidDragon'||m.type==='celestialTitan')m.damageBy[p.id]=(m.damageBy[p.id]||0)+amount;emitZone(world,p.zone,'damageNumber',{x:m.x,y:m.y,amount,crit,sourceId:p.id,targetId:m.id,comboStep:p.comboStep||0});emitZone(world,p.zone,'combatFx',{kind:'hit',x:m.x,y:m.y,sourceId:p.id,targetId:m.id,crit});if(crit)m.staggerUntil=Math.max(m.staggerUntil||0,now+120);if(m.hp>0)return true;addUltimateGauge(p,3.5);if(['forestWarden','dungeonGuardian','magmaTitan'].includes(m.type)&&m.zone.startsWith('dungeon:')){completeDungeon(world,m);m.respawnAt=Number.MAX_SAFE_INTEGER;}else if(m.type==='raidDragon')completeRaid(world,m);else if(m.type==='guildHydra')completeGuildRaid(world,m);else if(m.type==='celestialTitan')completeWeeklyRaid(world,m);else{if(m.type==='meadowGuardian')world.pendingPatterns=world.pendingPatterns.filter(x=>x.sourceId!==m.id);p.gold+=m.gold;p.kills++;guildQuestProgress(p,'kill',1);awardXp(p,m.xp);awardPetXp(p,Math.max(8,m.level*10));rewardKillMaterial(p,m.type);progressQuest(p,'kill',{target:m.type});if(m.zone==='field'){progressRegionStory(p,'kill',{target:m.type,region:regionAt(m.x,m.y).id});progressRegionalIncident(world,p,m);}tryCompanionReward(p,m.type);const boost=MONSTER_DEFS[m.type].boss?.55:.08;if(Math.random()<BALANCE_PROFILE.loot.potionChance)spawnDrop(world,m.zone,m.x+10,m.y,'potion',null,p.id);if(Math.random()<(MONSTER_DEFS[m.type].boss?BALANCE_PROFILE.loot.bossItemChance:BALANCE_PROFILE.loot.itemChance))spawnDrop(world,m.zone,m.x-10,m.y,'item',generateEquipment(m.level,rarityRoll(boost),p.classId),p.id);m.respawnAt=m.eventId?Number.MAX_SAFE_INTEGER:now+(['golem','meadowGuardian'].includes(m.type)?12000:4200);savePlayer(p);if(m.zone.startsWith('tower:'))checkTowerFloorClear(world,p,m.zone);}return true;}


function applyMonsterStatus(p,m,status){if(!status||!m||m.hp<=0)return;const now=Date.now(),power=status.tickMul?Math.max(1,Math.round(p.attack*status.tickMul)):0;m.statuses=m.statuses||{};m.statuses[status.id]={until:now+status.duration,nextTick:now+1000,power,sourceId:p.id};progressQuest(p,'statusApply');}
function applyPlayerStatus(p,id,duration,power=0,source='상태이상'){if(!p||p.hp<=0)return;const now=Date.now();p.statuses=p.statuses||{};p.statuses[id]={until:now+duration,nextTick:now+1000,power:Math.max(1,Math.round(power)),source};}
function processStatuses(world,entity,isPlayer,now){entity.statuses=entity.statuses||{};for(const[id,st]of Object.entries(entity.statuses)){if(now>=st.until){delete entity.statuses[id];continue;}if(['bleed','burn','poison'].includes(id)&&now>=st.nextTick){st.nextTick=now+1000;if(isPlayer)damagePlayer(world,entity,st.power,STATUS_DEFS[id]?.name||id);else{const source=world.players.get(st.sourceId);if(source&&entity.hp>0)hitMonster(world,source,entity,st.power,false,now);else entity.hp=Math.max(0,entity.hp-st.power);}}}}
function castActiveSkill(world,p,slotIndex){const skillId=p.activeSkills?.[slotIndex],def=ACTIVE_SKILLS[skillId],now=Date.now();if(now<(p.actionLockUntil||0))return;if(!def||!availableSkillsFor(p).includes(skillId))return io.to(p.id).emit('systemMessage','해당 슬롯에 사용할 수 있는 스킬이 없습니다.');const mods=skillModifiers(p),cd=def.cd*(1-mods.skillCdPct);if(now-(p.skillCooldowns[skillId]||0)<cd)return;p.skillCooldowns[skillId]=now;p.lastSkill=now;p.skillUntil=now+420;p.actionLockUntil=now+225;p.comboStep=0;let targets=[],fx={kind:def.effect||'slash',x:p.x,y:p.y,skillId,sourceId:p.id,classId:p.classId};
  if(def.kind==='circle'){targets=activeMonsters(world,p).filter(m=>dist2(p,m)<=def.radius**2);}
  else if(def.kind==='line'){const cone=assistConeForClass(p.classId,'line')-(def.maxHits===1?4:0),a=assistedLineTargets(world,p,def.range,def.width,cone);targets=a.targets.slice(0,def.maxHits||99);fx.x2=a.x2;fx.y2=a.y2;fx.assisted=!!a.assisted;fx.aimTargetId=a.aimTargetId||null;}
  else if(def.kind==='area'){const a=assistedAreaTarget(world,p,def.range,def.radius,assistConeForClass(p.classId,'area'));const tx=a.x,ty=a.y;targets=activeMonsters(world,p).filter(m=>(m.x-tx)**2+(m.y-ty)**2<=(def.radius+m.radius*.18)**2);fx.x=tx;fx.y=ty;fx.assisted=!!a.assisted;fx.aimTargetId=a.targetId||null;}
  else if(def.kind==='blink'){const lock=assistedBlinkTarget(world,p,def.range,p.classId==='rogue'?78:70),target=lock?.m;if(target){const zc=zoneConfig(p.zone,world);p.x=clamp(target.x-lock.dx*38,PLAYER_RADIUS,zc.width-PLAYER_RADIUS);p.y=clamp(target.y-lock.dy*38,PLAYER_RADIUS,zc.height-PLAYER_RADIUS);p.invulnerableUntil=now+400;targets=[target];fx.x2=target.x;fx.y2=target.y;fx.assisted=true;fx.aimTargetId=target.id;}else return io.to(p.id).emit('systemMessage',`${def.name} 범위 안에 적이 없습니다.`);}
  for(const m of targets){let mult=def.mult;if(def.finisher&&m.hp/m.maxHp<.35)mult*=1.65;const d=skillDamageRoll(p,mult);hitMonster(world,p,m,d.amount,d.crit,now);emitZone(world,p.zone,'skillHitFx',{x:m.x,y:m.y,skillId,classId:p.classId,sourceId:p.id,targetId:m.id,crit:d.crit});if(m.hp>0&&def.status)applyMonsterStatus(p,m,def.status);}
  if(def.healPct)p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*def.healPct));if(def.guardMs)p.guardUntil=now+def.guardMs;emitZone(world,p.zone,'combatFx',fx);savePlayer(p);
}
function scaleDungeonMonster(m,difficulty){const d=DIFFICULTIES[difficulty]||DIFFICULTIES.normal;m.maxHp=Math.round(m.baseMaxHp*d.hp);m.hp=m.maxHp;m.attack=Math.round(m.baseAttack*d.attack);m.xp=Math.round(m.xp*d.reward);m.gold=Math.round(m.gold*d.reward);m.difficulty=difficulty;if(MONSTER_DEFS[m.type]?.boss)m.breakMax=Math.max(120,Math.round(Math.sqrt(m.maxHp)*11+m.level*12));}
function canAffordMaterials(p,mats){return Object.entries(mats||{}).every(([id,n])=>(p.materials[id]||0)>=n);}
function spendMaterials(p,mats){for(const[id,n]of Object.entries(mats||{}))p.materials[id]=Math.max(0,(p.materials[id]||0)-n);}


function onlinePlayerByClientId(clientId){for(const world of worlds.values())for(const p of world.players.values())if(p.clientId===clientId)return{world,p};return null;}
function publicPlayer(q){return{id:q.id,clientId:q.clientId,name:q.name,className:displayClassName(q),level:q.level,zone:q.zone,partyId:q.partyId,guildId:q.guildId||null};}
function friendsView(p){return Array.from(p.friends||[]).map(cid=>{const live=onlinePlayerByClientId(cid)?.p,saved=saves[cid]||{};return{clientId:cid,name:live?.name||saved.name||'모험가',className:live?displayClassName(live):(CLASS_DEFS[saved.classId]?.name||'모험가'),level:live?.level||saved.level||1,online:!!live,zone:live?.zone||null,playerId:live?.id||null};}).sort((a,b)=>Number(b.online)-Number(a.online)||a.name.localeCompare(b.name));}
function guildCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let id='';do{id='';for(let i=0;i<6;i++)id+=chars[Math.floor(Math.random()*chars.length)];}while(guilds[id]);return id;}
function guildForPlayer(p){if(!p.guildId)return null;const g=normalizeGuild(guilds[p.guildId]);if(!g){p.guildId=null;return null;}return g;}
function saveGuildMemberSnapshot(p){const g=guildForPlayer(p);if(!g||!p.clientId)return;const old=g.members[p.clientId]||{};g.members[p.clientId]={name:p.name,role:old.role||'member',joinedAt:old.joinedAt||Date.now()};queueGuildSave();}
function guildQuestProgress(p,event,amount=1){const g=guildForPlayer(p);if(!g)return;normalizeGuild(g);for(const q of GUILD_QUEST_DEFS){if(q.event!==event)continue;const st=g.quests[q.id];if(st.done)continue;st.progress=Math.min(q.goal,(st.progress||0)+amount);if(st.progress>=q.goal){st.done=true;g.xp+=q.rewardXp;g.gold+=q.rewardGold;for(const member of Object.keys(g.members)){const live=onlinePlayerByClientId(member)?.p;if(live)io.to(live.id).emit('systemMessage',`길드 퀘스트 완료: ${q.name} · 길드 EXP +${q.rewardXp} / 길드 골드 +${q.rewardGold}`);}}}queueGuildSave();}
function guildView(p){const g=guildForPlayer(p);if(!g)return null;const me=g.members[p.clientId]||{};const members=Object.entries(g.members).map(([cid,m])=>{const live=onlinePlayerByClientId(cid)?.p;return{clientId:cid,name:live?.name||m.name||saves[cid]?.name||'모험가',role:m.role||'member',online:!!live,level:live?.level||saves[cid]?.level||1,className:live?displayClassName(live):(CLASS_DEFS[saves[cid]?.classId]?.name||'모험가'),playerId:live?.id||null};}).sort((a,b)=>(a.role==='master'?-1:0)-(b.role==='master'?-1:0)||Number(b.online)-Number(a.online));return{id:g.id,name:g.name,level:guildLevel(g),xp:g.xp,gold:g.gold,myRole:me.role||'member',members,warehouse:g.warehouse,warehouseMax:MAX_GUILD_WAREHOUSE,quests:GUILD_QUEST_DEFS.map(q=>({...q,progress:g.quests[q.id]?.progress||0,done:!!g.quests[q.id]?.done})),raidActive:false};}
function guildRankingView(){return Object.values(guilds).map(g=>normalizeGuild(g)).filter(Boolean).sort((a,b)=>guildLevel(b)-guildLevel(a)||b.xp-a.xp||b.gold-a.gold).slice(0,10).map((g,i)=>({rank:i+1,id:g.id,name:g.name,level:guildLevel(g),members:Object.keys(g.members||{}).length,xp:g.xp,gold:g.gold}));}
function matchView(world,p){if(!p.matchKey)return null;const q=world.matchQueues.get(p.matchKey)||[],row=q.find(x=>x.playerId===p.id);if(!row){p.matchKey=null;return null;}const [type,difficulty]=p.matchKey.split(':');return{key:p.matchKey,type,difficulty,count:q.length,preferred:MATCH_PREFERRED_SIZE,waitMs:Date.now()-row.joinedAt};}
function cancelMatchFor(world,p){if(!p?.matchKey)return;const key=p.matchKey,q=world.matchQueues.get(key)||[];world.matchQueues.set(key,q.filter(x=>x.playerId!==p.id));if((world.matchQueues.get(key)||[]).length===0)world.matchQueues.delete(key);p.matchKey=null;}
function createGuildRaid(world,p){const g=guildForPlayer(p);if(!g)return io.to(p.id).emit('systemMessage','길드에 가입해야 길드 레이드를 이용할 수 있습니다.');let inst=world.guildRaids.get(g.id);if(!inst||inst.completed){const id=randomId('gr').slice(-10),zone=`guildraid:${g.id}:${id}`,boss=spawnMonster(world,'guildHydra',zone,{x:1450,y:550});const onlineCount=Math.max(1,Object.keys(g.members).filter(cid=>!!onlinePlayerByClientId(cid)).length);boss.maxHp=boss.hp=Math.round(boss.maxHp*(.75+onlineCount*.25));boss.attack=Math.round(boss.attack*(.9+onlineCount*.08));boss.breakMax=Math.max(120,Math.round(Math.sqrt(boss.maxHp)*11+boss.level*12));inst={id,zone,guildId:g.id,bossId:boss.id,completed:false,createdAt:Date.now()};world.guildRaids.set(g.id,inst);for(let i=0;i<8;i++)spawnMonster(world,i%2?'cultist':'skeleton',zone,{x:500+(i%4)*230,y:230+Math.floor(i/4)*570});}
p.zone=inst.zone;p.mounted=false;const sp=spawnPointForZone(inst.zone);p.x=sp.x;p.y=sp.y;p.hp=p.maxHp;p.statuses={};p.invulnerableUntil=Date.now()+1600;io.to(p.id).emit('systemMessage',`${g.name} 길드 레이드 입장! 수호수 히드라를 토벌하세요.`);}
function completeGuildRaid(world,m){const parts=m.zone.split(':'),guildId=parts[1],g=normalizeGuild(guilds[guildId]);if(!g)return;m.respawnAt=Number.MAX_SAFE_INTEGER;const inst=world.guildRaids.get(guildId);if(inst)inst.completed=true;for(const p of world.players.values())if(p.zone===m.zone&&p.guildId===guildId){p.gold+=2200;awardXp(p,1600);rewardEquipment(p,20,.75,Math.random()<.12?'legendary':'epic');addMaterial(p,'reforgeStone',2);io.to(p.id).emit('systemMessage','길드 레이드 클리어! 2200G + 장비/재련석 보상');savePlayer(p);}g.xp+=650;g.gold+=1300;guildQuestProgress(Array.from(world.players.values()).find(p=>p.guildId===guildId)||{guildId},'raid',1);queueGuildSave();for(const cid of Object.keys(g.members)){const live=onlinePlayerByClientId(cid)?.p;if(live)io.to(live.id).emit('systemMessage',`${g.name} 길드 레이드 성공! 길드 EXP +650 / 길드 골드 +1300`);}}
function processMatchQueues(world,now){for(const [key,q0] of Array.from(world.matchQueues.entries())){const [type,difficulty]=key.split(':'),def=DUNGEON_DEFS[type];let q=q0.filter(row=>{const p=world.players.get(row.playerId);return p&&p.matchKey===key&&!p.partyId&&p.zone==='field'&&isTown(p.x,p.y)&&p.level>=(def?.minLevel||1);});if(q.length!==q0.length)world.matchQueues.set(key,q);if(!q.length){world.matchQueues.delete(key);continue;}const oldest=now-q[0].joinedAt,ready=q.length>=MATCH_PREFERRED_SIZE||(q.length>=MATCH_MIN_SIZE&&oldest>=MATCH_FALLBACK_MS);if(!ready)continue;const chosen=q.splice(0,Math.min(MATCH_PREFERRED_SIZE,q.length)),players=chosen.map(row=>world.players.get(row.playerId)).filter(Boolean);world.matchQueues.set(key,q);if(!q.length)world.matchQueues.delete(key);if(players.length<MATCH_MIN_SIZE)continue;const leader=players[0],partyId=createPartyCode(world),party={id:partyId,leaderId:leader.id,members:new Set(players.map(x=>x.id)),createdAt:Date.now()};world.parties.set(partyId,party);for(const pp of players){pp.partyId=partyId;pp.matchKey=null;progressQuest(pp,'party');io.to(pp.id).emit('systemMessage',`자동 매칭 완료! ${players.length}인 파티로 ${DUNGEON_DEFS[type].name}에 입장합니다.`);}createDungeon(world,leader,type,difficulty);}}

function partyView(world,p){if(!p.partyId)return null;const party=world.parties.get(p.partyId);if(!party)return null;return{id:party.id,leaderId:party.leaderId,isLeader:party.leaderId===p.id,max:MAX_PARTY,members:Array.from(party.members).map(id=>world.players.get(id)).filter(Boolean).map(q=>({id:q.id,name:q.name,className:displayClassName(q),level:q.level,zone:q.zone,hp:q.hp,maxHp:q.maxHp}))};}
function tradeView(world,p){if(!p.tradeId)return null;const trade=world.trades.get(p.tradeId);if(!trade)return null;const mine=trade.a===p.id?'a':'b',other=mine==='a'?'b':'a',op=world.players.get(trade[other]);const pack=side=>({gold:trade.offers[side].gold,items:Array.from(trade.offers[side].items).map(id=>{const owner=world.players.get(trade[side]);return owner?.inventory.find(i=>i.id===id);}).filter(Boolean)});return{id:trade.id,otherId:op?.id,otherName:op?.name||'상대',mine:pack(mine),other:pack(other),myConfirmed:trade.confirmed.has(p.id),otherConfirmed:op?trade.confirmed.has(op.id):false};}
function serializeFor(world,p){const now=Date.now(),zc=zoneConfig(p.zone,world),c=classDef(p.classId),smod=skillModifiers(p),set=setModifiers(p);const players=Array.from(world.players.values()).filter(q=>q.zone===p.zone).map(q=>({id:q.id,name:q.name,classId:q.classId,advancedClass:q.advancedClass,className:displayClassName(q),titleName:TITLE_DEFS[q.equippedTitle]?.name||'',x:q.x,y:q.y,facing:q.facing,hp:q.hp,maxHp:q.maxHp,level:q.level,xp:q.xp,xpNext:xpNeeded(q.level),gold:q.gold,attack:q.attack,defense:q.defense,speed:q.speed,crit:q.crit,attackingUntil:q.attackingUntil,skillUntil:q.skillUntil,ultimateUntil:q.ultimateUntil||0,ultimateId:q.ultimateId||null,dashUntil:q.dashUntil,comboStep:q.comboStep||0,lastComboAt:q.lastComboAt||0,partyId:q.partyId,moving:!!(q.input?.up||q.input?.down||q.input?.left||q.input?.right),equipmentVisual:Object.fromEntries(Object.entries(q.equipment||{}).map(([slot,it])=>[slot,it?{name:it.name,rarity:it.rarity,enhance:it.enhance||0,setId:it.setId||null}:null])),cosmeticVisual:cosmeticVisual(q),statuses:serializeStatuses(q,now),activePet:(()=>{const pet=activePet(q);return pet?{id:pet.id,type:pet.type,name:pet.name,level:pet.level,rarity:PET_DEFS[pet.type].rarity}:null;})(),mounted:!!q.mounted,mountId:q.mounted?q.activeMountId:null}));const monsters=Array.from(world.monsters.values()).filter(m=>m.zone===p.zone).map(m=>({id:m.id,type:m.type,name:MONSTER_DEFS[m.type].name,level:m.level,x:m.x,y:m.y,hp:m.hp,maxHp:m.maxHp,radius:m.radius,boss:!!MONSTER_DEFS[m.type].boss,phase:m.phase||1,lastAttack:m.lastAttack||0,breakGauge:m.breakGauge||0,breakMax:m.breakMax||0,brokenRemaining:Math.max(0,(m.brokenUntil||0)-now),statuses:serializeStatuses(m,now),respawnRemaining:m.hp<=0?Math.max(0,m.respawnAt-now):0}));const drops=Array.from(world.drops.values()).filter(d=>d.zone===p.zone&&(!d.ownerId||d.ownerId===p.id)).map(d=>({id:d.id,kind:d.kind,x:d.x,y:d.y,item:d.item?{name:d.item.name,rarity:d.item.rarity,slot:d.item.slot,setId:d.item.setId,enhance:d.item.enhance}:null}));const dungeonId=p.zone.startsWith('dungeon:')?p.zone.slice(8):null,inst=dungeonId?world.dungeons.get(dungeonId):null,exploreId=p.zone.startsWith('explore:')?p.zone.slice(8):null,exploreInst=exploreId?world.explorations.get(exploreId):null,exploreDef=exploreInst?MINI_DUNGEON_DEFS[exploreInst.type]:null,towerId=p.zone.startsWith('tower:')?p.zone.slice(6):null,towerInst=towerId?world.towers.get(towerId):null;const roomPlayers=Array.from(world.players.values()).filter(q=>q.id!==p.id&&q.zone===p.zone).map(q=>({id:q.id,name:q.name,className:displayClassName(q),level:q.level,partyId:q.partyId,guildId:q.guildId||null,distance:Math.round(Math.sqrt(dist2(p,q)))}));const available=availableSkillsFor(p).map(id=>({id,...ACTIVE_SKILLS[id]}));const skillSlots=(p.activeSkills||[]).map(id=>{const def=ACTIVE_SKILLS[id],cdTotal=def?def.cd*(1-smod.skillCdPct):0;return id&&def?{id,name:def.name,cdTotal,cdRemaining:Math.max(0,cdTotal-(now-(p.skillCooldowns[id]||0)))}:null;});return{world:{width:zc.width,height:zc.height,theme:zc.theme,zone:p.zone,town:zc.town,towns:p.zone==='field'?TOWNS:null,regions:p.zone==='field'?WORLD_RENDER_REGIONS:null,portals:p.zone==='field'?WORLD_PORTALS:null,chests:p.zone==='field'?chestViewFor(p):null,npcs:p.zone==='field'?NPCS:null,time:p.zone==='field'?worldTimeInfo(world,now):null,fieldEvent:p.zone==='field'&&world.activeFieldEvent?{id:world.activeFieldEvent.id,name:world.activeFieldEvent.name,region:world.activeFieldEvent.region,x:world.activeFieldEvent.x,y:world.activeFieldEvent.y,remaining:Math.max(0,world.activeFieldEvent.endsAt-now)}:null,currentRegion:p.zone==='field'?regionAt(p.x,p.y):null,currentTown:p.zone==='field'?townAt(p.x,p.y):null,lifeNodes:p.zone==='field'?lifeNodeView(world,p,now):null,obstacles:p.zone==='field'?WORLD_OBSTACLES:(p.zone.startsWith('interior:')?interiorObstaclesForZone(p.zone):null),rivers:p.zone==='field'?WORLD_RIVERS:null,fieldPaths:p.zone==='field'?FIELD_PATHS:null,fieldTerraces:p.zone==='field'?FIELD_TERRACES:null,fieldArenas:p.zone==='field'?FIELD_ARENAS:null,fieldHazards:p.zone==='field'?FIELD_HAZARDS.map(h=>({...h,active:fieldHazardActive(h,now,world)})):null,currentHazards:p.zone==='field'?fieldHazardsAt(p.x,p.y,now,world).map(h=>({id:h.id,name:h.name,kind:h.kind})):null,fieldGates:p.zone==='field'?FIELD_GATES.map(g=>{const st=world.fieldGates[g.id];return{...g,open:gateOpen(world,g,now),activated:Array.from(st?.activated||[]),remaining:Math.max(0,(st?.openUntil||0)-now)}}):null,buildings:p.zone==='field'?WORLD_BUILDINGS:null,dungeonEntrances:p.zone==='field'?DUNGEON_ENTRANCES:null,secrets:p.zone==='field'?WORLD_SECRETS:null,regionHubs:p.zone==='field'?REGION_HUBS:null,livingNpcs:p.zone==='field'?livingNpcView(world,now):null,hubEvolution:p.zone==='field'?hubEvolutionView(p):null,regionalIncident:p.zone==='field'?regionalIncidentView(world,now):null,worldEvolution:p.zone==='field'?worldEvolutionView(p):null,miniEntrances:p.zone==='field'?Object.entries(MINI_DUNGEON_DEFS).map(([id,d])=>({id,name:d.name,region:d.region,x:d.x,y:d.y,minLevel:d.minLevel})):null,interior:p.zone.startsWith('interior:')?interiorDefForZone(p.zone):null,exploration:exploreInst&&exploreDef?{id:exploreInst.id,type:exploreInst.type,name:exploreDef.name,activated:Array.from(exploreInst.activated),doorOpen:!!exploreInst.doorOpen,claimed:!!exploreInst.claimed,puzzles:exploreDef.puzzles,door:exploreDef.door,relic:exploreDef.relic,relicPos:exploreDef.relicPos}:null},roomPlayerCount:world.players.size,players,monsters,drops,self:{statPoints:p.statPoints,skillPoints:p.skillPoints,upgrades:p.upgrades,potions:p.potions,inventory:p.inventory,equipment:p.equipment,warehouse:p.warehouse,warehouseMax:MAX_WAREHOUSE,skillTree:p.skillTree,skillNodes:SKILL_TREES[p.classId],setBonuses:set.active,basicCdTotal:c.basicCd,basicCdRemaining:Math.max(0,c.basicCd-(now-p.lastAttack)),skillCdRemaining:skillSlots[0]?.cdRemaining||0,dashCdTotal:2600,dashCdRemaining:Math.max(0,2600-(now-p.lastDash)),skillName:skillSlots[0]?.name||c.skillName,quest:questView(p),firstHour:firstHourView(p),party:partyView(world,p),trade:tradeView(world,p),roomPlayers,shop:{stock:world.shopStock,restockRemaining:Math.max(0,world.shopRestockAt-now),potionCost:BALANCE_PROFILE.loot.potionCost},inventoryMax:MAX_INVENTORY,dungeons:Object.entries(DUNGEON_DEFS).map(([id,d])=>({id,name:d.name,minLevel:d.minLevel,desc:d.desc})),difficulties:Object.entries(DIFFICULTIES).map(([id,d])=>({id,name:d.name,hp:d.hp,attack:d.attack,reward:d.reward,rarity:d.rarity})),adventure:{zone:p.zone,dungeonType:inst?.type||null,difficulty:inst?.difficulty||null,dungeonCompleted:!!inst?.completed,dungeonRoomStage:inst?.roomStage||null,dungeonObjective:inst?.objective||null,dungeonEventPending:!!inst?.eventPending},advancedClass:p.advancedClass,advancedName:displayClassName(p),advancementReady:p.level>=10&&!p.advancedClass,advancementChoices:(ADVANCEMENT_CHOICES[p.classId]||[]).map(id=>({id,name:ADVANCED_CLASSES[id].name,desc:ADVANCED_CLASSES[id].desc})),availableSkills:available,activeSkills:p.activeSkills,skillSlots,ultimate:(()=>{const u=ultimateForPlayer(p);return{id:u.id,name:u.name,desc:u.desc,color:u.color,gauge:Math.round((p.ultimateGauge||0)*10)/10,ready:(p.ultimateGauge||0)>=100,key:'2',advancedClass:p.advancedClass||null};})(),ultimatePoints:p.ultimatePoints||0,ultimateTree:p.ultimateTree||defaultUltimateTree(),ultimateNodes:ULTIMATE_TREE_NODES,materials:p.materials,materialDefs:MATERIAL_DEFS,craftRecipes:Object.entries(CRAFT_RECIPES).map(([id,r])=>({id,...r})),statuses:serializeStatuses(p,now),reforgeStoneName:MATERIAL_DEFS.reforgeStone.name,openedChestCount:p.openedChests?.size||0,totalChestCount:WORLD_CHESTS.length,friends:friendsView(p),guild:guildView(p),guildRanking:guildRankingView(),matchmaking:matchView(world,p),customization:{appearance:p.appearance,unlocked:Array.from(p.cosmeticsUnlocked||[]),loadout:p.cosmeticLoadout,dyes:p.dyes,options:APPEARANCE_OPTIONS,defs:COSMETIC_DEFS,nearStylist:nearStylist(p),stylist:NPCS.stylist},companions:{pets:(p.pets||[]).map(pet=>({id:pet.id,type:pet.type,name:pet.name,level:pet.level,xp:pet.xp,xpNext:petXpNeeded(pet.level),rarity:PET_DEFS[pet.type].rarity,def:PET_DEFS[pet.type]})),activePetId:p.activePetId||null,mounts:(p.mounts||[]).map(id=>({id,...MOUNT_DEFS[id]})),activeMountId:p.activeMountId||null,mounted:!!p.mounted,mountDefs:MOUNT_DEFS,stablemaster:NPCS.stablemaster},life:{skills:p.lifeSkills,defs:LIFE_SKILL_DEFS,recipes:Object.entries(LIFE_RECIPES).map(([id,r])=>({id,...r})),xpNeeded:Object.fromEntries(Object.entries(p.lifeSkills).map(([id,row])=>[id,lifeXpNeeded(row.level)]))},endgame:{maxLevel:MAX_LEVEL,masteryLevel:p.masteryLevel||0,masteryXp:p.masteryXp||0,masteryXpNext:masteryXpNeeded(p.masteryLevel||0),masteryPoints:p.masteryPoints||0,mastery:p.mastery,masteryNodes:MASTERY_NODES,towerBest:p.towerBest||0,towerRuns:p.towerRuns||0,towerCurrent:towerInst?.floor||null,towerCheckpoint:Math.max(1,Math.floor((p.towerBest||0)/5)*5+1),weekly:{key:weeklyKey(now),claimed:p.weeklyRaidClearKey===weeklyKey(now),wins:p.weeklyRaidWins||0,resetAt:nextWeeklyResetAt(now)},season:{...p.season,maxTier:SEASON_MAX_TIER,xpNext:seasonXpNeeded(p.season?.tier||0)},achievements:Object.entries(ACHIEVEMENT_DEFS).map(([id,a])=>({id,...a,unlocked:p.achievements?.has(id)||false})),titles:Array.from(p.titles||[]).map(id=>({id,name:TITLE_DEFS[id]?.name||id})),equippedTitle:p.equippedTitle||'rookie',ranking:endgameRankingView(),nightmareClears:p.nightmareClears||0,hellClears:p.hellClears||0},market:{listings:marketListingView(p),priceGuide:marketPriceGuide(),materialListings:materialListingView(p),materialPriceGuide:materialPriceGuide(),myActive:market.listings.filter(x=>x.sellerClientId===p.clientId&&x.expiresAt>now).length,myMaterialActive:(market.materialListings||[]).filter(x=>x.sellerClientId===p.clientId&&x.expiresAt>now).length,maxMine:MAX_AUCTIONS_PER_PLAYER,tax:AUCTION_TAX,stats:{sales:market.stats.sales,volume:market.stats.volume,fees:market.stats.fees,taxes:market.stats.taxes}},mailbox:mailboxView(p),unreadMail:(p.mailbox||[]).filter(m=>!m.read).length,exploration:discoveryProgressView(p),balance:BALANCE_PROFILE}};}
function worldForSocket(socket){return socket.data.worldCode?worlds.get(socket.data.worldCode):null;}
function createPartyCode(world){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code='';do{code='';for(let i=0;i<5;i++)code+=chars[Math.floor(Math.random()*chars.length)];}while(world.parties.has(code));return code;}
function removeFromParty(world,p){if(!p.partyId)return;const party=world.parties.get(p.partyId);if(!party){p.partyId=null;return;}party.members.delete(p.id);if(party.members.size===0)world.parties.delete(party.id);else if(party.leaderId===p.id)party.leaderId=party.members.values().next().value;p.partyId=null;}
function ensurePartyForLeader(world,p){if(p.partyId)return world.parties.get(p.partyId);const id=createPartyCode(world),party={id,leaderId:p.id,members:new Set([p.id]),createdAt:Date.now()};world.parties.set(id,party);p.partyId=id;progressQuest(p,'party');return party;}
function createDungeon(world,starter,type,difficulty='normal'){const def=DUNGEON_DEFS[type],diff=DIFFICULTIES[difficulty]||DIFFICULTIES.normal;if(!def)return io.to(starter.id).emit('systemMessage','존재하지 않는 던전입니다.');const diffMin=difficulty==='hell'?20:difficulty==='nightmare'?12:def.minLevel;if(starter.level<Math.max(def.minLevel,diffMin))return io.to(starter.id).emit('systemMessage',`${def.name} ${diff.name}은 Lv.${Math.max(def.minLevel,diffMin)}부터 입장할 수 있습니다.`);const party=starter.partyId?world.parties.get(starter.partyId):null;if(party&&party.leaderId!==starter.id)return io.to(starter.id).emit('systemMessage','파티장만 던전을 시작할 수 있습니다.');const memberIds=party?Array.from(party.members):[starter.id],eligible=memberIds.map(id=>world.players.get(id)).filter(p=>p&&p.zone==='field'&&(isTown(p.x,p.y)||nearDungeonEntrance(p,type,190))&&p.level>=Math.max(def.minLevel,diffMin));if(!eligible.length)return io.to(starter.id).emit('systemMessage','마을 또는 해당 지역 던전 입구에서 입장할 수 있습니다.');const id=randomId('dg').slice(-12),zone=`dungeon:${id}`,inst={id,type,difficulty,partyId:party?.id||null,completed:false,createdAt:Date.now(),roomStage:type==='forest'?1:null,objective:type==='forest'?'입구의 수풀정령을 정리하라':null,eventPending:false,eventStartedAt:0,midChoice:null};world.dungeons.set(id,inst);const spawned=[];if(type==='forest'){for(let i=0;i<6;i++)spawned.push(spawnMonster(world,i%3===0?'wolf':'sprout',zone,{x:330+(i%3)*100+Math.random()*35,y:315+Math.floor(i/3)*310+Math.random()*45}));}else if(type==='abyss'){for(let i=0;i<11;i++)spawned.push(spawnMonster(world,'skeleton',zone,{x:420+(i%4)*310+Math.random()*80,y:230+Math.floor(i/4)*285+Math.random()*60}));for(let i=0;i<5;i++)spawned.push(spawnMonster(world,'cultist',zone,{x:760+i*190,y:170+(i%2)*720}));spawned.push(spawnMonster(world,'dungeonGuardian',zone,{x:def.width-170,y:def.height/2}));}else{for(let i=0;i<14;i++)spawned.push(spawnMonster(world,i%4===0?'orc':'emberling',zone,{x:400+(i%5)*300+Math.random()*60,y:200+Math.floor(i/5)*360+Math.random()*60}));spawned.push(spawnMonster(world,'magmaTitan',zone,{x:def.width-180,y:def.height/2}));}for(const mob of spawned)scaleDungeonMonster(mob,difficulty);for(const p of eligible){const sp=spawnPointForZone(zone);p.zone=zone;p.mounted=false;p.x=sp.x+Math.random()*45;p.y=sp.y+Math.random()*80;p.hp=p.maxHp;p.statuses={};p.invulnerableUntil=Date.now()+1500;progressFirstHour(p,'dungeonEnter',{type});io.to(p.id).emit('systemMessage',`${def.name} · ${diff.name} 난이도 입장!`);if(type==='forest')io.to(p.id).emit('dungeonEvent',{title:'제1구역 · 무너진 숲길',text:'봉인문을 열려면 입구를 점거한 몬스터를 모두 처치해야 한다.'});}}
function spawnForestDungeonRoom(world,inst,stage){const zone=`dungeon:${inst.id}`,diff=inst.difficulty;if(stage===2){const arr=[];for(let i=0;i<8;i++)arr.push(spawnMonster(world,i%4===0?'wolf':'sprout',zone,{x:780+(i%4)*95+Math.random()*30,y:245+Math.floor(i/4)*500+Math.random()*50}));for(const m of arr)scaleDungeonMonster(m,diff);inst.objective='깨어난 수호석 주변의 몬스터를 처치하라';emitZone(world,zone,'dungeonEvent',{title:'제2구역 · 잠든 수호석',text:'수호석의 선택이 던전 안의 에테르 흐름을 바꿨다.'});}else if(stage===3){const boss=spawnMonster(world,'forestWarden',zone,{x:DUNGEON_DEFS.forest.width-190,y:DUNGEON_DEFS.forest.height/2});scaleDungeonMonster(boss,diff);boss.phase=1;boss.lastPattern=0;inst.objective='숲의 수호자 에르다를 쓰러뜨려라';emitZone(world,zone,'dungeonEvent',{title:'최종구역 · 수호자의 정원',text:'타락한 에르다가 모습을 드러냈다. 뿌리 장판을 피해 공격하라!'});}}
function applyForestDungeonChoice(world,inst,choice,actor){if(!inst?.eventPending)return;inst.eventPending=false;inst.midChoice=choice==='inspect'?'inspect':'rest';const zone=`dungeon:${inst.id}`;for(const p of world.players.values())if(p.zone===zone){if(inst.midChoice==='rest'){p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*.45));p.potions=Math.min(99,p.potions+1);io.to(p.id).emit('systemMessage','정령의 샘이 HP를 회복시키고 물약 1개를 남겼습니다.');}else{p.invulnerableUntil=Date.now()+5000;p.statPoints+=1;io.to(p.id).emit('systemMessage','수호석의 기억을 읽었습니다. 스탯 포인트 +1 / 잠시 보호막이 생깁니다.');}savePlayer(p);}inst.roomStage=2;spawnForestDungeonRoom(world,inst,2);emitZone(world,zone,'dungeonChoiceResolved',{choice:inst.midChoice,by:actor?.name||'파티'});}
function updateDungeonInstances(world,now){for(const inst of world.dungeons.values()){if(inst.completed||inst.type!=='forest')continue;const zone=`dungeon:${inst.id}`;if(inst.eventPending){if(now-inst.eventStartedAt>20000)applyForestDungeonChoice(world,inst,'rest',null);continue;}const alive=Array.from(world.monsters.values()).filter(m=>m.zone===zone&&m.hp>0);if(inst.roomStage===1&&alive.length===0){inst.eventPending=true;inst.eventStartedAt=now;inst.objective='수호석의 기억을 선택하라';emitZone(world,zone,'dungeonStoryChoice',{id:'forest_shrine',title:'잠든 수호석',text:'폐허 속 수호석이 희미하게 빛난다. 어느 쪽을 택할까?',choices:[{id:'rest',text:'정령의 샘에서 잠시 쉰다 · 회복/물약'},{id:'inspect',text:'수호석의 기억을 읽는다 · 스탯 포인트/보호막'}]});}else if(inst.roomStage===2&&alive.length===0){inst.roomStage=3;spawnForestDungeonRoom(world,inst,3);}}}
function updateWeeklyRaidBoss(world,m,now){if(m.type!=='celestialTitan'||m.zone!=='weeklyraid'||m.hp<=0)return;const ratio=m.hp/m.maxHp,newPhase=ratio>.66?1:ratio>.30?2:3;if(newPhase!==m.phase){m.phase=newPhase;emitZone(world,'weeklyraid','systemMessage',newPhase===2?'아스트라 2페이즈: 별의 낙인이 시작됩니다!':'아스트라 최종 페이즈: 천공 붕괴!');}const cd=m.phase===1?5900:m.phase===2?4300:3000;if(now-(m.lastPattern||0)<cd)return;m.lastPattern=now;const players=Array.from(world.players.values()).filter(p=>p.zone==='weeklyraid'&&p.hp>0);if(!players.length)return;const target=players[Math.floor(Math.random()*players.length)],multi=m.phase>=3?2:1;for(let i=0;i<multi;i++){const t=players[(players.indexOf(target)+i)%players.length]||target;const pat={kind:'meteor',label:m.phase===3?'천공 붕괴':'별의 낙인',x:t.x+(i?120:0),y:t.y,radius:m.phase===1?135:170,damage:Math.round(m.attack*(m.phase===3?1.6:1.25)),zone:'weeklyraid',executeAt:now+1050,sourceId:m.id};world.pendingPatterns.push(pat);emitZone(world,'weeklyraid','bossWarning',{...pat,delay:1050,phase:m.phase});}}

function cancelTrade(world,trade,message='거래가 취소되었습니다.'){if(!trade)return;for(const id of [trade.a,trade.b]){const p=world.players.get(id);if(p){p.tradeId=null;io.to(id).emit('systemMessage',message);}}world.trades.delete(trade.id);}
function createTrade(world,a,b){const id=randomId('trade');const t={id,a:a.id,b:b.id,offers:{a:{items:new Set(),gold:0},b:{items:new Set(),gold:0}},confirmed:new Set(),createdAt:Date.now()};world.trades.set(id,t);a.tradeId=id;b.tradeId=id;return t;}
function tradeSide(trade,pid){return trade.a===pid?'a':trade.b===pid?'b':null;}
function completeTrade(world,trade){const a=world.players.get(trade.a),b=world.players.get(trade.b);if(!a||!b)return cancelTrade(world,trade);const ao=trade.offers.a,bo=trade.offers.b;if(a.gold<ao.gold||b.gold<bo.gold)return cancelTrade(world,trade,'거래 금액이 부족해 거래가 취소되었습니다.');const aItems=Array.from(ao.items).map(id=>a.inventory.find(i=>i.id===id)).filter(Boolean),bItems=Array.from(bo.items).map(id=>b.inventory.find(i=>i.id===id)).filter(Boolean);if(aItems.length!==ao.items.size||bItems.length!==bo.items.size)return cancelTrade(world,trade,'거래 아이템이 변경되어 거래가 취소되었습니다.');const aAfter=a.inventory.length-aItems.length+bItems.length,bAfter=b.inventory.length-bItems.length+aItems.length;if(aAfter>MAX_INVENTORY||bAfter>MAX_INVENTORY)return cancelTrade(world,trade,'인벤토리 공간이 부족해 거래가 취소되었습니다.');a.inventory=a.inventory.filter(i=>!ao.items.has(i.id));b.inventory=b.inventory.filter(i=>!bo.items.has(i.id));for(const item of aItems)b.inventory.push(item);for(const item of bItems)a.inventory.push(item);a.gold=a.gold-ao.gold+bo.gold;b.gold=b.gold-bo.gold+ao.gold;progressQuest(a,'trade');progressQuest(b,'trade');savePlayer(a);savePlayer(b);io.to(a.id).emit('systemMessage',`${b.name} 님과 거래 완료`);io.to(b.id).emit('systemMessage',`${a.name} 님과 거래 완료`);a.tradeId=null;b.tradeId=null;world.trades.delete(trade.id);}

function enhancementInfo(item){const e=item.enhance||0,pity=Math.max(0,Math.min(6,item.enhancePity||0));const base=90+item.level*20+RARITY_ORDER[item.rarity]*145;const cost=Math.round(base*(1+e*.76));let baseRate=1;if(e>=5)baseRate=.90;if(e>=8)baseRate=.72;if(e>=10)baseRate=.55;if(e>=12)baseRate=.38;if(e>=14)baseRate=.22;const rate=Math.min(.95,baseRate+pity*.025);return{cost,rate,baseRate,pity};}
function findOwnedItem(p,itemId){let item=p.inventory.find(i=>i.id===itemId);if(item)return{item,where:'inventory'};for(const[slot,it]of Object.entries(p.equipment))if(it?.id===itemId)return{item:it,where:'equipment',slot};return null;}

function damagePlayer(world,p,raw,source='공격'){
  if(!p||p.hp<=0)return false;const now=Date.now();
  if(now<p.invulnerableUntil){io.to(p.id).emit('evadeFx',{x:p.x,y:p.y,source});return false;}
  let adjusted=raw;if(now<(p.guardUntil||0))adjusted*=.58;const damage=Math.max(1,Math.round(adjusted*100/(100+p.defense*4)));p.hp=Math.max(0,p.hp-damage);addUltimateGauge(p,Math.min(3.2,1.0+damage/Math.max(30,p.maxHp*.18)));p.actionLockUntil=Math.max(p.actionLockUntil||0,now+85);io.to(p.id).emit('damageFx',{amount:damage,source});
  if(p.hp<=0){p.statuses={};p.comboStep=0;io.to(p.id).emit('systemMessage',`${source}에 쓰러졌습니다. 3초 뒤 부활합니다.`);setTimeout(()=>{const w=worlds.get(p.worldCode),live=w?.players.get(p.id);if(!live||live.hp>0)return;live.hp=live.maxHp;live.statuses={};live.comboStep=0;const sp=spawnPointForZone(live.zone);live.x=sp.x;live.y=sp.y;live.invulnerableUntil=Date.now()+1800;io.to(live.id).emit('systemMessage','부활했습니다. 다시 전투에 참여하세요!');},3000);}return true;
}
function scheduleRaidPattern(world,m,pattern){const executeAt=Date.now()+1000;world.pendingPatterns.push({...pattern,zone:'raid',executeAt,sourceId:m.id});emitZone(world,'raid','bossWarning',{...pattern,executeAt,delay:1000,phase:m.phase});}
function updateRaidBoss(world,m,now){if(m.type!=='raidDragon'||m.zone!=='raid'||m.hp<=0)return;const ratio=m.hp/m.maxHp,newPhase=ratio>.70?1:ratio>.35?2:3;if(newPhase!==m.phase){m.phase=newPhase;emitZone(world,'raid','systemMessage',newPhase===2?'이그니스 2페이즈! 화염이 더욱 거세집니다.':'이그니스 최종 페이즈! 광폭화합니다!');}
  const cd=m.phase===1?6500:m.phase===2?5000:3600;if(now-m.lastPattern<cd)return;m.lastPattern=now;const players=Array.from(world.players.values()).filter(p=>p.zone==='raid'&&p.hp>0);if(!players.length)return;const choice=Math.floor(Math.random()*(m.phase===1?2:3));
  if(choice===0){scheduleRaidPattern(world,m,{kind:'flameNova',label:'화염 폭발',x:m.x,y:m.y,radius:m.phase===3?300:240,damage:Math.round(m.attack*(m.phase===3?1.45:1.2))});}
  else if(choice===1){const target=players[Math.floor(Math.random()*players.length)];scheduleRaidPattern(world,m,{kind:'meteor',label:'낙하 운석',x:target.x,y:target.y,radius:m.phase===3?165:135,damage:Math.round(m.attack*1.35)});if(m.phase===3&&players.length>1){const t2=players[(players.indexOf(target)+1)%players.length];scheduleRaidPattern(world,m,{kind:'meteor',label:'연속 운석',x:t2.x,y:t2.y,radius:140,damage:Math.round(m.attack*1.15)});}}
  else{const target=players[Math.floor(Math.random()*players.length)];scheduleRaidPattern(world,m,{kind:'breath',label:'용의 브레스',x:target.x,y:target.y,radius:190,damage:Math.round(m.attack*1.55)});}
}
function scheduleZonePattern(world,m,pattern,delay=900){const executeAt=Date.now()+delay;const pat={...pattern,zone:m.zone,executeAt,sourceId:m.id};world.pendingPatterns.push(pat);emitZone(world,m.zone,'bossWarning',{...pat,delay,phase:m.phase||1});}
function updateStarterBoss(world,m,now){if(m.type!=='meadowGuardian'||m.hp<=0)return;const ratio=m.hp/m.maxHp,newPhase=ratio>.5?1:2;if(newPhase!==m.phase){m.phase=newPhase;emitZone(world,m.zone,'dungeonEvent',{title:'초원의 타락한 수호자 · 격노',text:'수호자가 땅의 에테르를 끌어모은다. 연속 충격파에 주의!'});}const cd=m.phase===1?4300:3000;if(now-(m.lastPattern||0)<cd)return;m.lastPattern=now;const players=Array.from(world.players.values()).filter(p=>p.zone===m.zone&&p.hp>0);if(!players.length)return;const target=players[Math.floor(Math.random()*players.length)];if(m.phase===1)scheduleZonePattern(world,m,{kind:'stomp',label:'대지 충격',x:m.x,y:m.y,radius:150,damage:Math.round(m.attack*1.25)},900);else{scheduleZonePattern(world,m,{kind:'stomp',label:'연속 충격파',x:m.x,y:m.y,radius:175,damage:Math.round(m.attack*1.25)},800);scheduleZonePattern(world,m,{kind:'root',label:'타락한 뿌리',x:target.x,y:target.y,radius:115,damage:Math.round(m.attack*1.05)},1250);}}
function updateForestWardenBoss(world,m,now){if(m.type!=='forestWarden'||m.hp<=0)return;const ratio=m.hp/m.maxHp,newPhase=ratio>.48?1:2;if(newPhase!==m.phase){m.phase=newPhase;emitZone(world,m.zone,'dungeonEvent',{title:'에르다 · 2페이즈',text:'수호자의 뿌리가 폭주한다. 장판이 두 번 연속 발생한다!'});}const cd=m.phase===1?4700:3300;if(now-(m.lastPattern||0)<cd)return;m.lastPattern=now;const players=Array.from(world.players.values()).filter(p=>p.zone===m.zone&&p.hp>0);if(!players.length)return;const t=players[Math.floor(Math.random()*players.length)];scheduleZonePattern(world,m,{kind:'roots',label:'고대 뿌리',x:t.x,y:t.y,radius:125,damage:Math.round(m.attack*1.15)},1000);if(m.phase===2)scheduleZonePattern(world,m,{kind:'roots',label:'뒤엉킨 뿌리',x:t.x+120,y:t.y,radius:105,damage:Math.round(m.attack)},1400);}
function executePatterns(world,now){const remaining=[];for(const pat of world.pendingPatterns){if(now<pat.executeAt){remaining.push(pat);continue;}for(const p of world.players.values())if(p.zone===pat.zone&&p.hp>0&&(p.x-pat.x)**2+(p.y-pat.y)**2<=pat.radius**2){damagePlayer(world,p,pat.damage,pat.label);if(['flameNova','meteor','breath'].includes(pat.kind)&&p.hp>0)applyPlayerStatus(p,'burn',4500,pat.damage*.10,pat.label);}emitZone(world,pat.zone,'combatFx',{kind:'bossImpact',patternKind:pat.kind,x:pat.x,y:pat.y,radius:pat.radius,label:pat.label,sourceId:pat.sourceId});}world.pendingPatterns=remaining;}

io.on('connection',socket=>{
  socket.data.securityStrikes=0;socket.data.rate=new Map();
  socket.use((packet,next)=>{const event=String(packet?.[0]||'');let ok=true;if(JSON.stringify(packet).length>64000)ok=false;else if(event==='input')ok=allowPacket(socket,'input',45,1000);else if(['attack','skill','castSkill','dash','usePotion'].includes(event))ok=allowPacket(socket,'combat',35,1000);else if(['chat','whisper'].includes(event))ok=allowPacket(socket,'chat',14,5000);else if(event.startsWith('auth'))ok=allowPacket(socket,'auth',12,60000);else if(!['pingCheck','requestServerList','joinWorld'].includes(event))ok=allowPacket(socket,'action',45,5000);if(!ok){securityStrike(socket,'요청이 너무 빠르거나 비정상적인 패킷이 감지되었습니다.');return;}next();});
  socket.on('requestServerList',()=>socket.emit('serverList',serverListView()));
  socket.on('pingCheck',stamp=>socket.emit('pongCheck',Number(stamp)||Date.now()));
  socket.on('authRegister',payload=>{if(!allowAuthIp(socket))return socket.emit('authError','로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요.');const r=serviceDb.register(payload?.username,payload?.password);if(!r.ok)return socket.emit('authError',r.error);const sess=serviceDb.createSession(r.account.id,SESSION_TTL_MS);bindAuth(socket,{account:r.account,expiresAt:sess.expiresAt});const imported=!!maybeImportLegacy(r.account.id,payload?.legacyClientId);authOk(socket,sess.token,r.account,imported);});
  socket.on('authLogin',payload=>{if(!allowAuthIp(socket))return socket.emit('authError','로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요.');const r=serviceDb.login(payload?.username,payload?.password);if(!r.ok)return socket.emit('authError',r.error);const sess=serviceDb.createSession(r.account.id,SESSION_TTL_MS);bindAuth(socket,{account:r.account,expiresAt:sess.expiresAt});const imported=!!maybeImportLegacy(r.account.id,payload?.legacyClientId);authOk(socket,sess.token,r.account,imported);});
  socket.on('authResume',payload=>{const session=validateAuthToken(socket,payload?.token);if(!session)return socket.emit('authExpired');const imported=!!maybeImportLegacy(session.account.id,payload?.legacyClientId);authOk(socket,payload.token,session.account,imported);});
  socket.on('authLogout',payload=>{serviceDb.revokeSession(payload?.token);socket.data.accountId=null;socket.emit('loggedOut');});
  socket.on('characterRefresh',()=>{if(!socket.data.accountId)return;socket.emit('characterList',{characters:accountPayload(socket.data.accountId),servers:serverListView()});});
  socket.on('characterCreate',payload=>{if(!socket.data.accountId)return socket.emit('authExpired');const classId=CLASS_DEFS[payload?.classId]?payload.classId:null,shard=shardById(payload?.serverId);if(!classId||!shard)return socket.emit('characterError','직업 또는 서버를 확인하세요.');const name=cleanText(payload?.name,12);const initial={name,classId,level:1,xp:0,gold:500,potions:2,questStage:0,questProgress:0,lastServerId:shard.id};const result=serviceDb.createCharacter({accountId:socket.data.accountId,name,classId,serverId:shard.id,save:initial,maxSlots:CHARACTER_SLOTS});if(!result.ok)return socket.emit('characterError',result.error);saves[result.character.id]=result.character.save;socket.emit('characterList',{characters:accountPayload(socket.data.accountId),servers:serverListView(),createdId:result.character.id});});
  socket.on('characterDelete',payload=>{if(!socket.data.accountId)return socket.emit('authExpired');const cid=cleanClientId(payload?.characterId),ch=serviceDb.getCharacter(cid);if(!ch||ch.accountId!==socket.data.accountId)return socket.emit('characterError','캐릭터를 찾지 못했습니다.');if(activeCharacterSockets.has(cid))return socket.emit('characterError','접속 중인 캐릭터는 삭제할 수 없습니다.');if(cleanText(payload?.confirmName,12)!==ch.name)return socket.emit('characterError','삭제 확인용 캐릭터 이름이 일치하지 않습니다.');if(saves[cid]?.guildId)return socket.emit('characterError','길드에 가입된 캐릭터는 먼저 길드를 탈퇴해야 합니다.');if((market.listings||[]).some(x=>x.sellerClientId===cid)||(market.materialListings||[]).some(x=>x.sellerClientId===cid))return socket.emit('characterError','경매장에 판매 중인 물품이 있어 삭제할 수 없습니다.');serviceDb.deleteCharacter(socket.data.accountId,cid);delete saves[cid];for(const data of Object.values(saves))if(Array.isArray(data?.friends)&&data.friends.includes(cid))data.friends=data.friends.filter(x=>x!==cid);queueSave();socket.emit('characterList',{characters:accountPayload(socket.data.accountId),servers:serverListView()});});
  socket.on('joinWorld',payload=>{if(socket.data.worldCode)return;if(!socket.data.accountId)return socket.emit('authExpired');const cid=cleanClientId(payload?.characterId),shard=shardById(payload?.serverId);if(!cid||!shard||!serviceDb.characterOwnedBy(socket.data.accountId,cid))return socket.emit('joinError','계정 소유 캐릭터를 선택하세요.');const ch=serviceDb.getCharacter(cid);if(!ch||ch.serverId!==shard.id)return socket.emit('joinError','이 캐릭터는 다른 서버에 생성되어 있습니다.');if(activeCharacterSockets.has(cid)&&activeCharacterSockets.get(cid)!==socket.id)return socket.emit('joinError','이 캐릭터는 이미 접속 중입니다.');const code=shard.id,world=worlds.get(code)||createWorld(code);if(world.players.size>=shard.maxPlayers)return socket.emit('joinError','이 서버는 현재 가득 찼습니다.');saves[cid]=ch.save;const p=playerFromSave(socket,{clientId:cid,name:ch.name,classId:ch.classId,serverId:shard.id},code);p.accountId=socket.data.accountId;p.serverId=shard.id;world.players.set(socket.id,p);activeCharacterSockets.set(cid,socket.id);socket.data.characterId=cid;socket.data.worldCode=code;socket.join(code);if(p.guildId)saveGuildMemberSnapshot(p);savePlayer(p);serviceDb.touchCharacter(cid,shard.id);socket.emit('joined',{id:socket.id,code,classId:p.classId,restored:true,characterId:cid,serverId:shard.id,serverName:shard.name});if((p.tutorialStage||0)===0&&!p.storyFlags?.openingSeen){setTimeout(()=>{if(world.players.has(socket.id))socket.emit('openingCinematic',{title:'에테르의 새벽',scenes:[{speaker:'기록',text:'오래전, 에테르 대륙을 지탱하던 수호석에 처음으로 균열이 생겼다.'},{speaker:'장로 아리아',text:'균열은 다시 움직이고 있다. 그리고 이상하게도, 너의 에테르가 그 파동에 응답하고 있구나.'},{speaker:'기록',text:'작은 마을의 첫 의뢰가 대륙 전체의 운명을 바꾸게 될 줄은 아직 아무도 몰랐다.'}]});},450);}io.to(code).emit('systemMessage',`${p.name}(${displayClassName(p)}) 님이 ${shard.name} 서버에 접속했습니다.`);});
  socket.on('leaveWorld',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),code=world?.code,cid=socket.data.characterId;if(cid&&activeCharacterSockets.get(cid)===socket.id)activeCharacterSockets.delete(cid);if(world&&p){saveGuildMemberSnapshot(p);cancelMatchFor(world,p);savePlayer(p);flushSavesNow();serviceDb.touchCharacter(p.clientId,p.serverId||world.code);if(p.tradeId)cancelTrade(world,world.trades.get(p.tradeId),'상대가 메뉴로 돌아가 거래가 취소되었습니다.');removeFromParty(world,p);world.players.delete(socket.id);socket.leave(world.code);io.to(world.code).emit('systemMessage',`${p.name} 님이 메뉴로 돌아갔습니다.`);if(world.players.size===0)setTimeout(()=>{const w=worlds.get(world.code);if(w&&w.players.size===0)worlds.delete(world.code);},60000);}socket.data.worldCode=null;socket.data.characterId=null;socket.emit('leftWorld',{characters:socket.data.accountId?accountPayload(socket.data.accountId):[],servers:serverListView()});});
  socket.on('openingCinematicDone',()=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;p.storyFlags=p.storyFlags||{};p.storyFlags.openingSeen=true;savePlayer(p);});
  socket.on('dialogueChoice',data=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const id=String(data?.id||'');if(id!=='elder_intro'||(p.tutorialStage||0)!==0||p.storyFlags?.elderChoice)return;const choice=String(data?.choice||'duty');const responses={duty:'그 눈빛이면 충분하다. 먼저 초원에서 네 힘을 증명해 보거라.',wander:'좋다. 세상을 보고 싶다면 먼저 돌아올 곳을 지킬 힘부터 갖춰야 한다.',why:'수호석이 너에게 반응한 이유는 나도 모른다. 답을 찾으려면 직접 앞으로 나아가야 한다.'};p.storyFlags=p.storyFlags||{};p.storyFlags.elderChoice=choice;progressQuest(p,'talkNpc');progressFirstHour(p,'talkNpc');socket.emit('npcDialogue',{npc:NPCS.quest.name,line:responses[choice]||responses.duty,quest:{title:'첫 의뢰 · 초원의 이상',text:'마을 밖으로 나가 초원의 상태를 확인하라.',reward:'첫 모험 진행'},choices:[]});savePlayer(p);});
  socket.on('dungeonEventChoice',data=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p||!p.zone.startsWith('dungeon:'))return;const inst=world.dungeons.get(p.zone.slice(8));if(!inst||inst.type!=='forest'||!inst.eventPending)return;applyForestDungeonChoice(world,inst,String(data?.choice||'rest'),p);});
  socket.on('input',raw=>{const p=worldForSocket(socket)?.players.get(socket.id);if(p)p.input={up:!!raw?.up,down:!!raw?.down,left:!!raw?.left,right:!!raw?.right};});
  socket.on('attack',()=>{
    const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p||p.hp<=0)return;
    const now=Date.now(),c=classDef(p.classId);if(now-p.lastAttack<c.basicCd||now<(p.actionLockUntil||0)||now<(p.skillUntil||0))return;
    const step=nextComboStep(p,now,c),comboMul=comboMultiplier(p);p.lastAttack=now;p.attackingUntil=now+(step===3?230:180);p.actionLockUntil=now+(step===3?150:105);
    if(['warrior','rogue','spear'].includes(p.classId)){
      const spear=p.classId==='spear',war=p.classId==='warrior';
      const range=spear?(step===3?128:112):war?(step===3?88:80):(step===3?78:72),offset=spear?72:war?54:48;
      const a=assistedMeleeTargets(world,p,range,offset,assistConeForClass(p.classId,'melee')),max=spear?(step===3?4:3):war?(step===3?3:2):(step===3?2:1);
      for(const m of a.targets.slice(0,max)){const d=damageRoll(p,comboMul);hitMonster(world,p,m,d.amount,d.crit,now);if(step===3&&m.hp>0)pushMonster(world,p,m,spear?34:war?42:26);}
      emitZone(world,p.zone,'combatFx',{kind:'slash',x:p.x,y:p.y,x2:a.tx,y2:a.ty,classId:p.classId,sourceId:p.id,comboStep:step,finisher:step===3,assisted:a.assisted,aimTargetId:a.aimTargetId});
    }else if(p.classId==='archer'){
      const a=assistedLineTargets(world,p,step===3?470:420,step===3?58:46,step===3?52:46),m=a.targets[0];if(m){const d=damageRoll(p,comboMul);hitMonster(world,p,m,d.amount,d.crit,now);}emitZone(world,p.zone,'combatFx',{kind:'arrow',x:p.x,y:p.y,x2:a.x2,y2:a.y2,classId:p.classId,sourceId:p.id,comboStep:step,finisher:step===3,assisted:a.assisted,aimTargetId:a.aimTargetId});
    }else{
      const cleric=p.classId==='cleric',travel=cleric?(step===3?330:300):(step===3?285:250),radius=cleric?(step===3?88:68):(step===3?98:76),a=assistedAreaTarget(world,p,travel,radius,assistConeForClass(p.classId,'area')),tx=a.x,ty=a.y;for(const m of activeMonsters(world,p))if((m.x-tx)**2+(m.y-ty)**2<=(radius+m.radius*.18)**2){const d=damageRoll(p,comboMul);hitMonster(world,p,m,d.amount,d.crit,now);}emitZone(world,p.zone,'combatFx',{kind:'magic',x:p.x,y:p.y,x2:tx,y2:ty,classId:p.classId,sourceId:p.id,comboStep:step,finisher:step===3,assisted:a.assisted,aimTargetId:a.targetId||null});
    }
  });
  socket.on('skill',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(p&&p.hp>0)castActiveSkill(world,p,0);});
  socket.on('castSkill',slot=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);const idx=Math.max(0,Math.min(3,Math.floor(Number(slot)||0)));if(p&&p.hp>0)castActiveSkill(world,p,idx);});
  socket.on('ultimateCast',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(p&&p.hp>0)castClassUltimate(world,p);});
  socket.on('advanceClass',advId=>{const p=worldForSocket(socket)?.players.get(socket.id),adv=ADVANCED_CLASSES[advId];if(!p||!adv||adv.base!==p.classId)return;if(p.advancedClass)return io.to(p.id).emit('systemMessage','이미 2차 전직을 완료했습니다.');if(p.level<10)return io.to(p.id).emit('systemMessage','2차 전직은 Lv.10부터 가능합니다.');p.advancedClass=advId;for(const id of adv.skills)if(!p.activeSkills.includes(id)){const idx=p.activeSkills.findIndex(x=>!x);if(idx>=0)p.activeSkills[idx]=id;}refreshStats(p,true);progressQuest(p,'advanceClass');savePlayer(p);const ult=ultimateForPlayer(p);io.to(p.id).emit('systemMessage',`2차 전직 완료: ${adv.name}! 새로운 액티브 스킬과 궁극기 [${ult.name}]이 해금되었습니다.`);io.to(p.id).emit('ultimateChanged',{id:ult.id,name:ult.name});});
  socket.on('equipActiveSkill',data=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const slot=Math.max(0,Math.min(3,Math.floor(Number(data?.slot)||0))),skillId=String(data?.skillId||'');if(!availableSkillsFor(p).includes(skillId))return;if(p.activeSkills.some((id,i)=>i!==slot&&id===skillId))return io.to(p.id).emit('systemMessage','같은 스킬을 두 슬롯에 장착할 수 없습니다.');p.activeSkills[slot]=skillId;progressQuest(p,'equipActiveSkill');savePlayer(p);io.to(p.id).emit('systemMessage',`${['E','R','C','V'][slot]} 슬롯에 ${ACTIVE_SKILLS[skillId].name} 장착`);});
  socket.on('craftItem',recipeId=>{const p=worldForSocket(socket)?.players.get(socket.id),r=CRAFT_RECIPES[recipeId];if(!p||!r)return;if(!serviceNear(p,'blacksmith',190))return io.to(p.id).emit('systemMessage','대장장이 브람 근처에서 제작할 수 있습니다.');if(p.level<r.minLevel)return io.to(p.id).emit('systemMessage',`Lv.${r.minLevel}부터 제작 가능합니다.`);if(p.gold<r.cost||!canAffordMaterials(p,r.mats))return io.to(p.id).emit('systemMessage','골드 또는 제작 재료가 부족합니다.');if(p.inventory.length>=MAX_INVENTORY)return io.to(p.id).emit('systemMessage','인벤토리가 가득 찼습니다.');p.gold-=r.cost;spendMaterials(p,r.mats);const item=generateEquipment(Math.max(r.minLevel,p.level),r.rarity,p.classId,r.slot);item.name=r.name;p.inventory.push(item);progressQuest(p,'craft');savePlayer(p);io.to(p.id).emit('systemMessage',`${r.name} 제작 완료! ${RARITIES[r.rarity].name} 장비를 획득했습니다.`);});
  socket.on('reforgeItem',itemId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;if(!serviceNear(p,'blacksmith',190))return io.to(p.id).emit('systemMessage','대장장이 브람 근처에서 재련할 수 있습니다.');const found=findOwnedItem(p,itemId);if(!found)return;const info=reforgeInfo(found.item);if(p.gold<info.cost||(p.materials.reforgeStone||0)<info.stones)return io.to(p.id).emit('systemMessage',`재련에 ${info.cost}G / 재련석 ${info.stones}개가 필요합니다.`);p.gold-=info.cost;p.materials.reforgeStone-=info.stones;found.item.affixes=generateAffixes(found.item.rarity,found.item.level);refreshStats(p,false);progressQuest(p,'reforge');savePlayer(p);io.to(p.id).emit('systemMessage',`${found.item.name} 랜덤 옵션 재련 완료!`);});
  socket.on('setActivePet',petId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const pet=(p.pets||[]).find(x=>x.id===petId);if(!pet)return;p.activePetId=pet.id;refreshStats(p,false);progressQuest(p,'petSummon');savePlayer(p);io.to(p.id).emit('systemMessage',`${pet.name} 소환! 자동 줍기와 전투 보조가 활성화됩니다.`);});
  socket.on('dismissPet',()=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;p.activePetId=null;refreshStats(p,false);savePlayer(p);io.to(p.id).emit('systemMessage','펫을 소환 해제했습니다.');});
  socket.on('renamePet',data=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const pet=(p.pets||[]).find(x=>x.id===data?.petId);if(!pet)return;const name=cleanText(data?.name,12);if(!name)return;pet.name=name;savePlayer(p);io.to(p.id).emit('systemMessage',`펫 이름을 ${name}(으)로 변경했습니다.`);});
  socket.on('updateAppearance',data=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;if(!nearStylist(p))return io.to(p.id).emit('systemMessage','스타일리스트 루미 근처에서 외형을 변경할 수 있습니다.');const next=defaultAppearance({...p.appearance,...data});const changed=JSON.stringify(next)!==JSON.stringify(p.appearance);if(!changed)return;const cost=100;if(p.gold<cost)return io.to(p.id).emit('systemMessage',`외형 변경에 ${cost}G가 필요합니다.`);p.gold-=cost;p.appearance=next;savePlayer(p);io.to(p.id).emit('systemMessage',`외형 변경 완료 · ${cost}G`);});
  socket.on('buyCosmetic',id=>{const p=worldForSocket(socket)?.players.get(socket.id),def=COSMETIC_DEFS[id];if(!p||!def)return;if(!nearStylist(p))return io.to(p.id).emit('systemMessage','스타일리스트 루미 근처에서 코스튬을 구매할 수 있습니다.');if(p.cosmeticsUnlocked.has(id))return io.to(p.id).emit('systemMessage','이미 보유한 외형입니다.');if(p.gold<def.cost)return io.to(p.id).emit('systemMessage',`${def.cost}G가 필요합니다.`);p.gold-=def.cost;p.cosmeticsUnlocked.add(id);p.cosmeticLoadout[def.slot]=id;savePlayer(p);io.to(p.id).emit('systemMessage',`외형 획득: ${def.name}`);});
  socket.on('equipCosmetic',data=>{const p=worldForSocket(socket)?.players.get(socket.id),slot=String(data?.slot||''),id=data?.id?String(data.id):null;if(!p||!COSMETIC_SLOTS.includes(slot))return;if(id&&(!p.cosmeticsUnlocked.has(id)||COSMETIC_DEFS[id]?.slot!==slot))return;p.cosmeticLoadout[slot]=id;savePlayer(p);io.to(p.id).emit('systemMessage',id?`${COSMETIC_DEFS[id].name} 외형 적용`:`${slot==='wings'?'날개':'오라'} 외형 해제`);});
  socket.on('setCosmeticDye',data=>{const p=worldForSocket(socket)?.players.get(socket.id),slot=String(data?.slot||''),color=String(data?.color||'');if(!p||!['costume','weapon'].includes(slot)||!APPEARANCE_OPTIONS.dyeColors.includes(color))return;if(!nearStylist(p))return io.to(p.id).emit('systemMessage','염색은 스타일리스트 루미 근처에서 가능합니다.');const cost=25;if(p.gold<cost)return io.to(p.id).emit('systemMessage',`${cost}G가 필요합니다.`);p.gold-=cost;p.dyes[slot]=color;savePlayer(p);io.to(p.id).emit('systemMessage',`${slot==='costume'?'코스튬':'무기'} 염색 완료 · ${cost}G`);});

  socket.on('buyMount',mountId=>{const p=worldForSocket(socket)?.players.get(socket.id),d=MOUNT_DEFS[mountId];if(!p||!d||mountId!=='brownHorse')return;if(!serviceNear(p,'stablemaster',190))return io.to(p.id).emit('systemMessage','마구간지기 루카 근처에서 탈것을 구매할 수 있습니다.');if((p.mounts||[]).includes(mountId))return io.to(p.id).emit('systemMessage','이미 보유한 탈것입니다.');if(p.gold<d.cost)return io.to(p.id).emit('systemMessage',`${d.cost}G가 필요합니다.`);p.gold-=d.cost;unlockMount(p,mountId);savePlayer(p);});
  socket.on('toggleMount',mountId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||p.hp<=0)return;if(p.zone!=='field')return io.to(p.id).emit('systemMessage','탈것은 필드에서만 탑승할 수 있습니다.');const id=mountId&&p.mounts?.includes(mountId)?mountId:p.activeMountId;if(!id||!p.mounts?.includes(id))return io.to(p.id).emit('systemMessage','보유한 탈것을 먼저 선택하세요.');if(p.mounted&&p.activeMountId===id){p.mounted=false;io.to(p.id).emit('systemMessage','탈것에서 내렸습니다.');}else{p.activeMountId=id;p.mounted=true;progressQuest(p,'mountRide');io.to(p.id).emit('systemMessage',`${MOUNT_DEFS[id].name} 탑승! 이동속도 x${MOUNT_DEFS[id].speed.toFixed(2)}`);}savePlayer(p);});
  socket.on('dash',()=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||p.hp<=0)return;const now=Date.now();if(now-p.lastDash<2600)return;p.lastDash=now;p.dashUntil=now+220;p.invulnerableUntil=now+300;p.actionLockUntil=0;io.to(p.id).emit('evadeReadyFx',{x:p.x,y:p.y});});
  socket.on('usePotion',()=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||p.hp<=0||p.potions<=0||p.hp>=p.maxHp)return;p.potions--;const heal=Math.round(p.maxHp*.55);p.hp=Math.min(p.maxHp,p.hp+heal);io.to(p.id).emit('systemMessage',`회복 물약 사용: HP +${heal}`);savePlayer(p);});
  socket.on('upgradeStat',stat=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||p.statPoints<=0||!['str','vit','agi','luck'].includes(stat))return;p.statPoints--;p.upgrades[stat]++;refreshStats(p,stat==='vit');savePlayer(p);io.to(p.id).emit('systemMessage','스탯 강화 완료!');});
  socket.on('upgradeSkill',skillId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||p.skillPoints<=0)return;const node=SKILL_TREES[p.classId].find(n=>n.id===skillId);if(!node)return;const cur=p.skillTree[node.id]||0;if(cur>=node.max)return;p.skillTree[node.id]=cur+1;p.skillPoints--;refreshStats(p,false);progressQuest(p,'skillSpend');savePlayer(p);io.to(p.id).emit('systemMessage',`${node.name} Lv.${p.skillTree[node.id]} 습득`);});
  socket.on('upgradeUltimateNode',nodeId=>{const p=worldForSocket(socket)?.players.get(socket.id),def=ULTIMATE_TREE_NODES[nodeId];if(!p||!def||p.ultimatePoints<=0)return;const cur=p.ultimateTree?.[nodeId]||0;if(cur>=def.max)return;p.ultimateTree=p.ultimateTree||defaultUltimateTree();p.ultimateTree[nodeId]=cur+1;p.ultimatePoints--;savePlayer(p);io.to(p.id).emit('systemMessage',`${def.name} Lv.${p.ultimateTree[nodeId]} 강화`);});
  socket.on('equipItem',itemId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const idx=p.inventory.findIndex(i=>i.id===itemId);if(idx<0)return;const item=p.inventory[idx];if(item.classReq&&item.classReq!==p.classId)return io.to(p.id).emit('systemMessage',`${classDef(item.classReq).name} 전용 무기입니다.`);const old=p.equipment[item.slot];p.inventory.splice(idx,1);if(old)p.inventory.push(old);p.equipment[item.slot]=item;refreshStats(p,item.slot==='armor');progressQuest(p,'equip');progressQuest(p,'equipRarity',{rarity:item.rarity});syncPassiveQuest(p);savePlayer(p);io.to(p.id).emit('systemMessage',`${item.name} +${item.enhance||0} 장착 완료`);});
  socket.on('unequipItem',slot=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||!SLOT_NAMES[slot]||!p.equipment[slot])return;if(p.inventory.length>=MAX_INVENTORY)return io.to(p.id).emit('systemMessage','인벤토리가 가득 찼습니다.');p.inventory.push(p.equipment[slot]);p.equipment[slot]=null;refreshStats(p,false);savePlayer(p);});
  socket.on('sellItem',itemId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p||!serviceNear(p,'merchant',180))return io.to(p?.id||socket.id).emit('systemMessage','상인 리오 근처에서 판매할 수 있습니다.');const idx=p.inventory.findIndex(i=>i.id===itemId);if(idx<0)return;const[item]=p.inventory.splice(idx,1),gold=Math.max(1,Math.round(item.price*BALANCE_PROFILE.loot.vendorSellRate*(1+(item.enhance||0)*.15)));p.gold+=gold;savePlayer(p);io.to(p.id).emit('systemMessage',`${item.name} 판매 +${gold}G`);});
  socket.on('buyShop',data=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p||!serviceNear(p,'merchant',180))return io.to(p?.id||socket.id).emit('systemMessage','상인 리오 근처에서 상점을 이용하세요.');if(data?.kind==='potion'){if(p.gold<BALANCE_PROFILE.loot.potionCost)return io.to(p.id).emit('systemMessage','골드가 부족합니다.');p.gold-=BALANCE_PROFILE.loot.potionCost;p.potions=Math.min(99,p.potions+1);progressQuest(p,'buy');savePlayer(p);return io.to(p.id).emit('systemMessage','회복 물약 구매 +1');}const row=world.shopStock.find(s=>s.stockId===data?.stockId);if(!row)return;if(p.gold<row.cost)return io.to(p.id).emit('systemMessage','골드가 부족합니다.');if(p.inventory.length>=MAX_INVENTORY)return io.to(p.id).emit('systemMessage','인벤토리가 가득 찼습니다.');p.gold-=row.cost;p.inventory.push({...row.item,id:randomId('item')});progressQuest(p,'buy');savePlayer(p);io.to(p.id).emit('systemMessage',`${row.item.name} 구매 완료`);});
  socket.on('enhanceItem',itemId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p||!serviceNear(p,'blacksmith',180))return io.to(p?.id||socket.id).emit('systemMessage','대장장이 브람 근처에서 강화할 수 있습니다.');const found=findOwnedItem(p,itemId);if(!found)return;const item=found.item;if((item.enhance||0)>=15)return io.to(p.id).emit('systemMessage','최대 강화 단계입니다.');const info=enhancementInfo(item);if(p.gold<info.cost)return io.to(p.id).emit('systemMessage',`골드 부족 · 필요 ${info.cost}G`);p.gold-=info.cost;const success=Math.random()<info.rate;if(success){item.enhance=(item.enhance||0)+1;item.enhancePity=0;refreshStats(p,false);progressQuest(p,'enhance');io.to(p.id).emit('systemMessage',`${item.name} +${item.enhance} 강화 성공!`);}else{item.enhancePity=Math.min(6,(item.enhancePity||0)+1);io.to(p.id).emit('systemMessage',`${item.name} 강화 실패. 장비는 유지됩니다. 다음 성공 확률 보정 +${Math.round(item.enhancePity*2.5)}%`);}savePlayer(p);});
  socket.on('depositWarehouse',itemId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||!serviceNear(p,'banker',180))return io.to(p?.id||socket.id).emit('systemMessage','창고지기 미나 근처에서 이용하세요.');if(p.warehouse.length>=MAX_WAREHOUSE)return io.to(p.id).emit('systemMessage','창고가 가득 찼습니다.');const idx=p.inventory.findIndex(i=>i.id===itemId);if(idx<0)return;p.warehouse.push(p.inventory.splice(idx,1)[0]);progressQuest(p,'warehouse');savePlayer(p);io.to(p.id).emit('systemMessage','장비를 창고에 보관했습니다.');});
  socket.on('withdrawWarehouse',itemId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||!serviceNear(p,'banker',180))return io.to(p?.id||socket.id).emit('systemMessage','창고지기 미나 근처에서 이용하세요.');if(p.inventory.length>=MAX_INVENTORY)return io.to(p.id).emit('systemMessage','인벤토리가 가득 찼습니다.');const idx=p.warehouse.findIndex(i=>i.id===itemId);if(idx<0)return;p.inventory.push(p.warehouse.splice(idx,1)[0]);savePlayer(p);io.to(p.id).emit('systemMessage','장비를 인벤토리로 가져왔습니다.');});
  socket.on('friendRequest',targetId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),target=world?.players.get(targetId);if(!p||!target||p.id===target.id)return;if(p.friends.has(target.clientId))return io.to(p.id).emit('systemMessage','이미 친구입니다.');io.to(target.id).emit('friendRequest',{fromId:p.id,fromName:p.name});io.to(p.id).emit('systemMessage',`${target.name} 님에게 친구 요청을 보냈습니다.`);});
  socket.on('acceptFriendRequest',fromId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),from=world?.players.get(fromId);if(!p||!from||!p.clientId||!from.clientId)return;p.friends.add(from.clientId);from.friends.add(p.clientId);savePlayer(p);savePlayer(from);io.to(p.id).emit('systemMessage',`${from.name} 님과 친구가 되었습니다.`);io.to(from.id).emit('systemMessage',`${p.name} 님과 친구가 되었습니다.`);});
  socket.on('removeFriend',clientId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||!p.friends.has(clientId))return;p.friends.delete(clientId);const other=onlinePlayerByClientId(clientId)?.p;if(other&&p.clientId){other.friends.delete(p.clientId);savePlayer(other);}else if(saves[clientId]?.friends&&p.clientId){saves[clientId].friends=saves[clientId].friends.filter(x=>x!==p.clientId);queueSave();}savePlayer(p);io.to(p.id).emit('systemMessage','친구 목록에서 삭제했습니다.');});
  socket.on('whisper',data=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const text=cleanText(data?.text,120),cid=String(data?.clientId||'');if(!text||!cid)return;const found=onlinePlayerByClientId(cid);if(!found)return io.to(p.id).emit('systemMessage','상대가 오프라인입니다.');const target=found.p;io.to(target.id).emit('whisper',{from:true,name:p.name,clientId:p.clientId,text});io.to(p.id).emit('whisper',{from:false,name:target.name,clientId:target.clientId,text});});
  socket.on('createGuild',nameRaw=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;if(p.guildId)return io.to(p.id).emit('systemMessage','이미 길드에 가입되어 있습니다.');const name=cleanText(nameRaw,12);if(name.length<2)return io.to(p.id).emit('systemMessage','길드 이름은 2글자 이상 입력하세요.');if(Object.values(guilds).some(g=>g.name===name))return io.to(p.id).emit('systemMessage','이미 사용 중인 길드 이름입니다.');if(p.gold<1000)return io.to(p.id).emit('systemMessage','길드 창설에는 1000G가 필요합니다.');p.gold-=1000;const id=guildCode(),g=normalizeGuild({id,name,xp:0,gold:0,members:{},warehouse:[],questDay:dayKey(),quests:{}});g.members[p.clientId]={name:p.name,role:'master',joinedAt:Date.now()};guilds[id]=g;p.guildId=id;savePlayer(p);queueGuildSave();io.to(p.id).emit('systemMessage',`길드 ${name} 창설 완료 · 코드 ${id}`);});
  socket.on('joinGuild',codeRaw=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;if(p.guildId)return io.to(p.id).emit('systemMessage','이미 길드에 가입되어 있습니다.');const code=cleanText(codeRaw,8).toUpperCase(),g=normalizeGuild(guilds[code]);if(!g)return io.to(p.id).emit('systemMessage','존재하지 않는 길드 코드입니다.');if(Object.keys(g.members).length>=MAX_GUILD_MEMBERS)return io.to(p.id).emit('systemMessage','길드 정원이 가득 찼습니다.');g.members[p.clientId]={name:p.name,role:'member',joinedAt:Date.now()};p.guildId=g.id;savePlayer(p);queueGuildSave();io.to(p.id).emit('systemMessage',`${g.name} 길드에 가입했습니다.`);});
  socket.on('guildInvite',targetId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),target=world?.players.get(targetId),g=guildForPlayer(p);if(!p||!target||!g)return;if(target.guildId)return io.to(p.id).emit('systemMessage','상대는 이미 길드에 가입되어 있습니다.');if((g.members[p.clientId]?.role||'member')!=='master')return io.to(p.id).emit('systemMessage','길드 마스터만 초대할 수 있습니다.');io.to(target.id).emit('guildInvite',{fromId:p.id,fromName:p.name,guildId:g.id,guildName:g.name});io.to(p.id).emit('systemMessage',`${target.name} 님에게 길드 초대를 보냈습니다.`);});
  socket.on('acceptGuildInvite',fromId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),from=world?.players.get(fromId),g=from?guildForPlayer(from):null;if(!p||!from||!g||p.guildId)return;if(Object.keys(g.members).length>=MAX_GUILD_MEMBERS)return io.to(p.id).emit('systemMessage','길드 정원이 가득 찼습니다.');g.members[p.clientId]={name:p.name,role:'member',joinedAt:Date.now()};p.guildId=g.id;savePlayer(p);queueGuildSave();io.to(p.id).emit('systemMessage',`${g.name} 길드에 가입했습니다.`);});
  socket.on('leaveGuild',()=>{const p=worldForSocket(socket)?.players.get(socket.id),g=p?guildForPlayer(p):null;if(!p||!g)return;const members=Object.keys(g.members);if(g.members[p.clientId]?.role==='master'&&members.length>1)return io.to(p.id).emit('systemMessage','마스터는 다른 길드원이 있을 때 탈퇴할 수 없습니다.');delete g.members[p.clientId];p.guildId=null;if(Object.keys(g.members).length===0)delete guilds[g.id];savePlayer(p);queueGuildSave();io.to(p.id).emit('systemMessage','길드에서 탈퇴했습니다.');});
  socket.on('guildDonateGold',amountRaw=>{const p=worldForSocket(socket)?.players.get(socket.id),g=p?guildForPlayer(p):null;if(!p||!g)return;const amount=Math.max(0,Math.min(p.gold,Math.floor(Number(amountRaw)||0)));if(amount<1)return;p.gold-=amount;g.gold+=amount;g.xp+=Math.floor(amount/20);savePlayer(p);queueGuildSave();io.to(p.id).emit('systemMessage',`길드에 ${amount}G 기부 · 길드 EXP +${Math.floor(amount/20)}`);});
  socket.on('guildDeposit',itemId=>{const p=worldForSocket(socket)?.players.get(socket.id),g=p?guildForPlayer(p):null;if(!p||!g)return;if(g.warehouse.length>=MAX_GUILD_WAREHOUSE)return io.to(p.id).emit('systemMessage','길드 창고가 가득 찼습니다.');const idx=p.inventory.findIndex(i=>i.id===itemId);if(idx<0)return;g.warehouse.push(p.inventory.splice(idx,1)[0]);savePlayer(p);queueGuildSave();io.to(p.id).emit('systemMessage','장비를 길드 창고에 보관했습니다.');});
  socket.on('guildWithdraw',itemId=>{const p=worldForSocket(socket)?.players.get(socket.id),g=p?guildForPlayer(p):null;if(!p||!g)return;if(p.inventory.length>=MAX_INVENTORY)return io.to(p.id).emit('systemMessage','인벤토리가 가득 찼습니다.');const idx=g.warehouse.findIndex(i=>i.id===itemId);if(idx<0)return;p.inventory.push(g.warehouse.splice(idx,1)[0]);savePlayer(p);queueGuildSave();io.to(p.id).emit('systemMessage','길드 창고에서 장비를 가져왔습니다.');});
  socket.on('enterGuildRaid',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.zone!=='field'||!isTown(p.x,p.y))return io.to(p.id).emit('systemMessage','마을 안에서 길드 레이드에 입장하세요.');createGuildRaid(world,p);});
  socket.on('queueMatch',data=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.partyId)return io.to(p.id).emit('systemMessage','파티에 속한 상태에서는 자동 매칭을 신청할 수 없습니다.');if(p.zone!=='field'||!isTown(p.x,p.y))return io.to(p.id).emit('systemMessage','마을 안에서 자동 매칭을 신청하세요.');const type=DUNGEON_DEFS[data?.type]?data.type:'forest',difficulty=DIFFICULTIES[data?.difficulty]?data.difficulty:'normal',def=DUNGEON_DEFS[type];if(p.level<def.minLevel)return io.to(p.id).emit('systemMessage',`${def.name}은 Lv.${def.minLevel}부터 매칭 가능합니다.`);cancelMatchFor(world,p);const key=`${type}:${difficulty}`,q=world.matchQueues.get(key)||[];q.push({playerId:p.id,joinedAt:Date.now()});world.matchQueues.set(key,q);p.matchKey=key;io.to(p.id).emit('systemMessage',`${def.name} ${DIFFICULTIES[difficulty].name} 자동 매칭 신청 완료`);});
  socket.on('cancelMatch',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;cancelMatchFor(world,p);io.to(p.id).emit('systemMessage','자동 매칭을 취소했습니다.');});
  socket.on('createParty',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.partyId)return io.to(p.id).emit('systemMessage','이미 파티에 속해 있습니다.');const party=ensurePartyForLeader(world,p);io.to(p.id).emit('systemMessage',`파티 생성 완료 · 코드 ${party.id}`);});
  socket.on('joinParty',codeRaw=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.partyId)return io.to(p.id).emit('systemMessage','이미 파티에 속해 있습니다.');const code=cleanText(codeRaw,8).toUpperCase(),party=world.parties.get(code);if(!party)return io.to(p.id).emit('systemMessage','존재하지 않는 파티 코드입니다.');if(party.members.size>=MAX_PARTY)return io.to(p.id).emit('systemMessage','파티가 가득 찼습니다.');party.members.add(p.id);p.partyId=party.id;progressQuest(p,'party');for(const id of party.members)io.to(id).emit('systemMessage',`${p.name} 님이 파티에 참가했습니다.`);});
  socket.on('inviteParty',targetId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),target=world?.players.get(targetId);if(!p||!target||p.id===target.id)return;if(target.partyId)return io.to(p.id).emit('systemMessage','상대가 이미 파티에 속해 있습니다.');const party=ensurePartyForLeader(world,p);if(party.leaderId!==p.id)return io.to(p.id).emit('systemMessage','파티장만 초대할 수 있습니다.');if(party.members.size>=MAX_PARTY)return io.to(p.id).emit('systemMessage','파티가 가득 찼습니다.');io.to(target.id).emit('partyInvite',{fromId:p.id,fromName:p.name,partyId:party.id});io.to(p.id).emit('systemMessage',`${target.name} 님에게 파티 초대를 보냈습니다.`);});
  socket.on('acceptPartyInvite',fromId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),from=world?.players.get(fromId);if(!p||!from||p.partyId)return;const party=from.partyId?world.parties.get(from.partyId):null;if(!party||party.leaderId!==from.id||party.members.size>=MAX_PARTY)return io.to(p.id).emit('systemMessage','파티 초대가 만료되었습니다.');party.members.add(p.id);p.partyId=party.id;progressQuest(p,'party');for(const id of party.members)io.to(id).emit('systemMessage',`${p.name} 님이 파티에 참가했습니다.`);});
  socket.on('leaveParty',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p||!p.partyId)return;const old=p.partyId;removeFromParty(world,p);io.to(p.id).emit('systemMessage',`파티 ${old}에서 나왔습니다.`);});
  socket.on('enterDungeon',data=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.zone!=='field'||!isTown(p.x,p.y))return io.to(p.id).emit('systemMessage','마을 안에서 던전에 입장하세요.');const type=typeof data==='string'?data:data?.type,difficulty=typeof data==='string'?'normal':data?.difficulty;createDungeon(world,p,type||'forest',DIFFICULTIES[difficulty]?difficulty:'normal');});
  socket.on('spendMastery',node=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||!MASTERY_NODES[node])return;if(p.level<MAX_LEVEL)return io.to(p.id).emit('systemMessage','Lv.99부터 초월 포인트를 사용할 수 있습니다.');if((p.masteryPoints||0)<=0)return io.to(p.id).emit('systemMessage','사용 가능한 초월 포인트가 없습니다.');if((p.mastery?.[node]||0)>=50)return io.to(p.id).emit('systemMessage','해당 초월 노드는 최대 단계입니다.');p.masteryPoints--;p.mastery[node]=(p.mastery[node]||0)+1;refreshStats(p,false);savePlayer(p);io.to(p.id).emit('systemMessage',`${MASTERY_NODES[node].name} +1`);});
  socket.on('equipTitle',id=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||!p.titles?.has(id)||!TITLE_DEFS[id])return;p.equippedTitle=id;savePlayer(p);io.to(p.id).emit('systemMessage',`칭호 [${TITLE_DEFS[id].name}] 적용`);});
  socket.on('enterTower',data=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.zone!=='field'||!isTown(p.x,p.y))return io.to(p.id).emit('systemMessage','마을에서 무한의 탑에 입장할 수 있습니다.');createTower(world,p,!!data?.checkpoint);});
  socket.on('enterWeeklyRaid',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.level<20)return io.to(p.id).emit('systemMessage','주간 레이드는 Lv.20부터 입장할 수 있습니다.');if(p.zone!=='field'||!isTown(p.x,p.y))return io.to(p.id).emit('systemMessage','마을에서 주간 레이드에 입장하세요.');ensureWeeklyRaidBoss(world);p.zone='weeklyraid';p.mounted=false;const sp=spawnPointForZone('weeklyraid');p.x=sp.x;p.y=sp.y;p.hp=p.maxHp;p.statuses={};p.invulnerableUntil=Date.now()+1800;io.to(p.id).emit('systemMessage',p.weeklyRaidClearKey===weeklyKey()?'이번 주 첫 보상은 이미 획득했습니다. 반복 보상으로 참여합니다.':'주간 레이드 입장! 이번 주 첫 클리어 보상을 노려보세요.');});
  socket.on('exitEndgame',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(!(p.zone==='weeklyraid'||p.zone.startsWith('tower:')))return;p.zone='field';const sp=spawnPointForZone('field');p.x=sp.x;p.y=sp.y;p.hp=p.maxHp;p.statuses={};p.invulnerableUntil=Date.now()+1200;});
  socket.on('enterRaid',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.zone!=='field'||!isTown(p.x,p.y))return io.to(p.id).emit('systemMessage','마을 안에서 레이드에 입장하세요.');ensureRaidBoss(world);p.zone='raid';p.mounted=false;const sp=spawnPointForZone('raid');p.x=sp.x;p.y=sp.y;p.hp=p.maxHp;p.invulnerableUntil=Date.now()+1800;io.to(p.id).emit('systemMessage','홍염룡 레이드 입장! 보스의 장판 패턴을 피하세요.');});
  socket.on('returnField',()=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||p.zone==='field')return;p.zone='field';p.mounted=false;const sp=spawnPointForZone('field');p.x=sp.x;p.y=sp.y;p.hp=p.maxHp;p.invulnerableUntil=Date.now()+1500;io.to(p.id).emit('systemMessage','에테르 마을로 귀환했습니다.');});
  socket.on('worldInteract',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;
    if(p.zone.startsWith('explore:')){handleMiniExplorationInteract(world,p);return;}
    if(p.zone.startsWith('interior:')){const def=interiorDefForZone(p.zone);if(!def)return;const exit={x:480,y:590};if((p.x-exit.x)**2+(p.y-exit.y)**2<=105**2){p.zone='field';p.x=def.return.x;p.y=def.return.y;p.invulnerableUntil=Date.now()+900;io.to(p.id).emit('systemMessage',`${def.name}에서 나왔습니다.`);return;}for(const [service,npc] of Object.entries(def.serviceNpcs||{})){if((p.x-npc.x)**2+(p.y-npc.y)**2<=110**2){io.to(p.id).emit('interiorService',{service,name:npc.name});return;}}const a=def.action;if(a&&(p.x-a.x)**2+(p.y-a.y)**2<=105**2){const now=Date.now();if(now-(p.lastInteriorAction||0)<12000)return io.to(p.id).emit('systemMessage','잠시 후 다시 이용할 수 있습니다.');p.lastInteriorAction=now;if(a.kind==='rest'){p.hp=p.maxHp;p.statuses={};io.to(p.id).emit('systemMessage','편안히 쉬었습니다. HP와 상태이상이 모두 회복되었습니다.');}else if(a.kind==='forge'){addMaterial(p,'reforgeStone',1);io.to(p.id).emit('systemMessage','작업대를 조사해 재련석 조각을 발견했습니다. 재련석 +1');}else{io.to(p.id).emit('systemMessage','원정 게시판에서 주변 숨겨진 길과 던전의 위치를 확인했습니다. 미니맵을 살펴보세요.');}savePlayer(p);return;}io.to(p.id).emit('systemMessage','NPC, 출구 또는 상호작용 가능한 실내 오브젝트 가까이에서 X를 누르세요.');return;}
    if(p.zone!=='field')return;
    const gateDef=FIELD_GATES.find(g=>g.switches.some(sw=>(p.x-sw.x)**2+(p.y-sw.y)**2<=95**2));
    if(gateDef){const st=world.fieldGates[gateDef.id],sw=gateDef.switches.find(sw=>(p.x-sw.x)**2+(p.y-sw.y)**2<=95**2);if(gateOpen(world,gateDef)){io.to(p.id).emit('systemMessage',`${gateDef.name}은 이미 열려 있습니다.`);return;}st.activated.add(sw.id);emitZone(world,'field','systemMessage',`${sw.name} 작동 · 봉인 ${st.activated.size}/${gateDef.switches.length}`);if(st.activated.size>=gateDef.switches.length){st.openUntil=Date.now()+gateDef.openMs;st.activated.clear();emitZone(world,'field','dungeonEvent',{title:`${gateDef.name} 해제`,text:'봉인석이 공명하며 중앙 문이 열렸다. 2분 동안 통과할 수 있다.'});}return;}
    const hub=REGION_HUBS.map(h=>({...h,d:(p.x-h.x)**2+(p.y-h.y)**2})).sort((a,b)=>a.d-b.d)[0];if(hub&&hub.d<=105**2){if(p.level<hub.minLevel)return io.to(p.id).emit('systemMessage',`${hub.name}의 의뢰는 Lv.${hub.minLevel}부터 진행할 수 있습니다.`);const q=currentRegionStory(p,hub.region);if(q?.event==='talk'){io.to(p.id).emit('npcDialogue',{npc:hub.npc.name,line:`${WORLD_REGIONS.find(r=>r.id===hub.region)?.name}에 이상한 에테르 흐름이 감지되고 있어. 네 도움이 필요해.`,quest:{title:q.title,text:q.text,reward:`${q.rewardGold}G · EXP ${q.rewardXp}`},choices:[]});progressRegionStory(p,'talk',{region:hub.region});}else io.to(p.id).emit('npcDialogue',{npc:hub.npc.name,line:q?`현재 의뢰를 계속 진행해 줘. ${q.text}`:'이 지역의 조사는 끝났어. 다른 지역의 탐사대도 네 도움이 필요할 거야.',quest:q?{title:q.title,text:q.text,reward:`진행 ${p.regionStories[hub.region].progress}/${q.goal}`} : null,choices:[]});return;}
    const living=nearestLivingNpc(world,p,95);if(living){const incident=world.regionalIncident?.region===living.region;const line=incident?'지금은 위험해! 거점 주변의 적부터 막아 줘!':(living.speech||living.lines?.[0]||'오늘도 무사히 돌아오길 바랄게.');io.to(p.id).emit('npcDialogue',{npc:living.name,line,quest:null,choices:[]});living.speech=line;living.speechUntil=Date.now()+3500;living.action='talk';return;}
    const mini=Object.entries(MINI_DUNGEON_DEFS).map(([id,d])=>({id,...d,d2:(p.x-d.x)**2+(p.y-d.y)**2})).sort((a,b)=>a.d2-b.d2)[0];if(mini&&mini.d2<=115**2){createMiniExploration(world,p,mini.id);return;}
    const building=WORLD_BUILDINGS.map(b=>({...b,d:(p.x-b.entrance.x)**2+(p.y-b.entrance.y)**2})).sort((a,b)=>a.d-b.d)[0];if(building&&building.d<=100**2){const def=INTERIOR_DEFS[building.interior];p.returnPoint={x:p.x,y:p.y};p.zone=`interior:${building.interior}`;p.mounted=false;p.x=480;p.y=550;p.invulnerableUntil=Date.now()+900;io.to(p.id).emit('systemMessage',`${building.name}에 들어왔습니다. 출구에서 X를 누르면 밖으로 나갑니다.`);return;}
    const entrance=DUNGEON_ENTRANCES.map(e=>({...e,d:(p.x-e.x)**2+(p.y-e.y)**2})).sort((a,b)=>a.d-b.d)[0];if(entrance&&entrance.d<=115**2){if(p.level<entrance.minLevel)return io.to(p.id).emit('systemMessage',`${entrance.name}은 Lv.${entrance.minLevel}부터 입장할 수 있습니다.`);createDungeon(world,p,entrance.type,'normal');return;}
    const secret=WORLD_SECRETS.map(e=>({...e,d:(p.x-e.x)**2+(p.y-e.y)**2})).sort((a,b)=>a.d-b.d)[0];if(secret&&secret.d<=90**2){if(p.level<secret.minLevel)return io.to(p.id).emit('systemMessage',`이 숨겨진 길은 Lv.${secret.minLevel} 이상이 되어야 통과할 수 있습니다.`);const flag=`secret_${secret.id}`;p.x=secret.destX;p.y=secret.destY;p.invulnerableUntil=Date.now()+1000;if(!p.storyFlags[flag]){p.storyFlags[flag]=true;p.gold+=secret.rewardGold;addMaterial(p,'reforgeStone',1);markTreasure(p,`secret:${secret.id}`);savePlayer(p);io.to(p.id).emit('systemMessage',`숨겨진 길 발견: ${secret.name}! 탐험 보상 ${secret.rewardGold}G + 재련석 1개`);}else io.to(p.id).emit('systemMessage',`숨겨진 길을 통과했습니다: ${secret.name}`);return;}
    const lifeNode=nearestLifeNode(world,p,90);if(lifeNode&&gatherLifeNode(world,p,lifeNode))return;
    const portal=WORLD_PORTALS.map(x=>({...x,d:(p.x-x.x)**2+(p.y-x.y)**2})).sort((a,b)=>a.d-b.d)[0];if(portal&&portal.d<=105**2){p.x=portal.destX;p.y=portal.destY;p.invulnerableUntil=Date.now()+1200;io.to(p.id).emit('systemMessage',`${portal.name} 사용 → ${portal.dest}`);return;}
    const chest=WORLD_CHESTS.filter(c=>!p.openedChests?.has(c.id)).map(c=>({...c,d:(p.x-c.x)**2+(p.y-c.y)**2})).sort((a,b)=>a.d-b.d)[0];if(chest&&chest.d<=90**2){p.openedChests.add(chest.id);markTreasure(p,`chest:${chest.id}`);const gold=120+chest.level*35;p.gold+=gold;rewardEquipment(p,chest.level,.25+chest.level*.015,Math.random()<.06?'legendary':null);if(Math.random()<.55)addMaterial(p,'reforgeStone',1);savePlayer(p);io.to(p.id).emit('systemMessage',`숨겨진 보물상자 발견! ${gold}G + 장비 보상`);return;}
    io.to(p.id).emit('systemMessage','가까운 출입구, 던전, 숨겨진 길, 생활 자원, 포탈 또는 보물상자가 없습니다.');
  });
  socket.on('talkNpc',()=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p||!nearPoint(p,NPCS.quest,190))return io.to(p?.id||socket.id).emit('systemMessage','장로 아리아에게 가까이 가세요.');if((p.tutorialStage||0)===0&&!p.storyFlags?.elderChoice){return socket.emit('npcDialogue',{id:'elder_intro',npc:NPCS.quest.name,line:'수호석이 네 에테르에 반응했다. 위험한 부탁이지만, 초원의 이상을 조사해 줄 수 있겠니?',quest:{title:'첫 의뢰 · 초원의 이상',text:'선택에 따라 대화가 달라지지만 첫 여정은 동일하게 이어집니다.',reward:'40 EXP · 100G'},choices:[{id:'duty',text:'마을을 지키겠습니다.'},{id:'wander',text:'세상 밖을 보고 싶어요.'},{id:'why',text:'왜 제가 선택된 거죠?'}]});}const q=currentQuest(p),line=STORY_LINES[Math.min(p.questStage,STORY_LINES.length-1)]?.[0]||'네 이름은 이미 마을의 전설이 되었구나.';progressQuest(p,'talkNpc');socket.emit('npcDialogue',{npc:NPCS.quest.name,line,quest:q?{title:q.title,text:q.text,reward:`${q.rewardGold}G · 스탯 ${q.rewardStat} · 스킬 ${q.rewardSkill}`}:{title:'모든 여정 완료',text:'이제 네가 새로운 이야기를 만들 차례다.',reward:'전설의 모험가'},choices:[]});});
  socket.on('requestTrade',targetId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),target=world?.players.get(targetId);if(!p||!target||p.id===target.id)return;if(p.tradeId||target.tradeId)return io.to(p.id).emit('systemMessage','이미 거래 중인 플레이어가 있습니다.');if(p.zone!==target.zone||dist2(p,target)>300**2)return io.to(p.id).emit('systemMessage','거래 대상에게 가까이 가세요.');io.to(target.id).emit('tradeRequest',{fromId:p.id,fromName:p.name});io.to(p.id).emit('systemMessage',`${target.name} 님에게 거래를 요청했습니다.`);});
  socket.on('acceptTrade',fromId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),from=world?.players.get(fromId);if(!p||!from||p.tradeId||from.tradeId||p.zone!==from.zone||dist2(p,from)>320**2)return;createTrade(world,from,p);io.to(from.id).emit('systemMessage',`${p.name} 님과 거래를 시작합니다.`);io.to(p.id).emit('systemMessage',`${from.name} 님과 거래를 시작합니다.`);});
  socket.on('tradeToggleItem',itemId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),trade=p?.tradeId?world?.trades.get(p.tradeId):null;if(!p||!trade)return;const side=tradeSide(trade,p.id),offer=trade.offers[side];if(!p.inventory.some(i=>i.id===itemId))return;if(offer.items.has(itemId))offer.items.delete(itemId);else offer.items.add(itemId);trade.confirmed.clear();});
  socket.on('tradeSetGold',value=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),trade=p?.tradeId?world?.trades.get(p.tradeId):null;if(!p||!trade)return;const side=tradeSide(trade,p.id);trade.offers[side].gold=Math.max(0,Math.min(p.gold,Math.floor(Number(value)||0)));trade.confirmed.clear();});
  socket.on('confirmTrade',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),trade=p?.tradeId?world?.trades.get(p.tradeId):null;if(!p||!trade)return;trade.confirmed.add(p.id);if(trade.confirmed.has(trade.a)&&trade.confirmed.has(trade.b))completeTrade(world,trade);});
  socket.on('cancelTrade',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id),trade=p?.tradeId?world?.trades.get(p.tradeId):null;if(trade)cancelTrade(world,trade);});
  socket.on('lifeCraft',recipeId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;if(p.zone!=='field'||!townAt(p.x,p.y))return io.to(p.id).emit('systemMessage','생활 제작은 마을 안에서 이용하세요.');lifeCraft(p,String(recipeId||''));});
  socket.on('materialAuctionList',data=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;processMaterialMarketExpiry();if(p.zone!=='field'||!townAt(p.x,p.y))return io.to(p.id).emit('systemMessage','재료 등록은 마을 안에서 가능합니다.');const materialId=String(data?.materialId||''),owned=p.materials?.[materialId]||0,count=Math.max(1,Math.min(999,Math.floor(Number(data?.count)||0))),price=Math.max(10,Math.min(5000000,Math.floor(Number(data?.price)||0))),hours=[1,6,24].includes(Number(data?.hours))?Number(data.hours):24;if(!MATERIAL_DEFS[materialId]||owned<count)return io.to(p.id).emit('systemMessage','등록할 재료 수량이 부족합니다.');if((market.materialListings||[]).filter(x=>x.sellerClientId===p.clientId&&x.expiresAt>Date.now()).length>=MAX_AUCTIONS_PER_PLAYER)return io.to(p.id).emit('systemMessage','재료 경매 등록 한도에 도달했습니다.');const fee=marketListingFee(price,hours);if(p.gold<fee)return io.to(p.id).emit('systemMessage',`등록 수수료 ${fee}G가 부족합니다.`);p.gold-=fee;p.materials[materialId]-=count;const listing={id:randomId('matauc'),sellerClientId:p.clientId,sellerName:p.name,materialId,count,price,createdAt:Date.now(),expiresAt:Date.now()+hours*3600000};market.materialListings=market.materialListings||[];market.materialListings.unshift(listing);market.stats.fees+=fee;queueMarketSave();savePlayer(p);progressQuest(p,'materialAuctionList');io.to(p.id).emit('systemMessage',`재료 등록: ${materialName(materialId)} x${count} · ${price}G`);});
  socket.on('materialAuctionCancel',id=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const idx=(market.materialListings||[]).findIndex(x=>x.id===id&&x.sellerClientId===p.clientId);if(idx<0)return;const[x]=market.materialListings.splice(idx,1);addMaterial(p,x.materialId,x.count);queueMarketSave();savePlayer(p);io.to(p.id).emit('systemMessage',`${materialName(x.materialId)} x${x.count} 등록 취소`);});
  socket.on('materialAuctionBuy',id=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;processMaterialMarketExpiry();if(p.zone!=='field'||!townAt(p.x,p.y))return io.to(p.id).emit('systemMessage','재료 구매는 마을 안에서 가능합니다.');const idx=(market.materialListings||[]).findIndex(x=>x.id===id);if(idx<0)return io.to(p.id).emit('systemMessage','이미 판매되었거나 만료된 재료입니다.');const x=market.materialListings[idx];if(x.sellerClientId===p.clientId)return io.to(p.id).emit('systemMessage','자신의 재료는 구매할 수 없습니다.');if(p.gold<x.price)return io.to(p.id).emit('systemMessage','골드가 부족합니다.');market.materialListings.splice(idx,1);p.gold-=x.price;addMaterial(p,x.materialId,x.count);const tax=Math.max(1,Math.round(x.price*AUCTION_TAX)),sellerGold=x.price-tax;deliverMail(x.sellerClientId,{from:'에테르 재료 시장',title:'생활 재료 판매 완료',body:`${materialName(x.materialId)} x${x.count} 판매 완료`,attachment:{gold:sellerGold,item:null}});market.stats.taxes+=tax;market.stats.volume+=x.price;market.stats.sales++;market.materialHistory=market.materialHistory||[];market.materialHistory.push({...x,buyerClientId:p.clientId,soldAt:Date.now()});if(market.materialHistory.length>300)market.materialHistory=market.materialHistory.slice(-300);queueMarketSave();savePlayer(p);io.to(p.id).emit('systemMessage',`재료 구매 완료: ${materialName(x.materialId)} x${x.count}`);});
  socket.on('auctionList',data=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;processMarketExpiry();if(p.zone!=='field'||!townAt(p.x,p.y))return io.to(p.id).emit('systemMessage','경매장 등록은 마을 안에서만 가능합니다.');const itemId=String(data?.itemId||''),item=p.inventory.find(i=>i.id===itemId);if(!item)return io.to(p.id).emit('systemMessage','등록할 장비를 찾지 못했습니다.');if(market.listings.filter(x=>x.sellerClientId===p.clientId&&x.expiresAt>Date.now()).length>=MAX_AUCTIONS_PER_PLAYER)return io.to(p.id).emit('systemMessage',`경매 등록은 최대 ${MAX_AUCTIONS_PER_PLAYER}개까지 가능합니다.`);if(market.listings.filter(x=>x.expiresAt>Date.now()).length>=MAX_AUCTION_LISTINGS)return io.to(p.id).emit('systemMessage','현재 경매장이 가득 찼습니다. 잠시 후 다시 시도하세요.');const price=Math.max(10,Math.min(5000000,Math.floor(Number(data?.price)||0))),hours=[1,6,24].includes(Number(data?.hours))?Number(data.hours):24;if(price<10)return io.to(p.id).emit('systemMessage','판매가는 10G 이상이어야 합니다.');const fee=marketListingFee(price,hours);if(p.gold<fee)return io.to(p.id).emit('systemMessage',`등록 수수료 ${fee}G가 부족합니다.`);p.gold-=fee;p.inventory=p.inventory.filter(i=>i.id!==itemId);const listing={id:randomId('auc'),sellerClientId:p.clientId,sellerName:p.name,item,price,createdAt:Date.now(),expiresAt:Date.now()+hours*3600000,durationHours:hours};market.listings.unshift(listing);market.stats.fees+=fee;queueMarketSave();savePlayer(p);progressQuest(p,'auctionList');io.to(p.id).emit('systemMessage',`경매 등록 완료: ${item.name} · ${price}G · 수수료 ${fee}G`);});
  socket.on('auctionCancel',listingId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const idx=market.listings.findIndex(x=>x.id===listingId&&x.sellerClientId===p.clientId);if(idx<0)return;const [listing]=market.listings.splice(idx,1);deliverMail(p.clientId,{from:'에테르 경매장',title:'판매 취소 물품',body:`${listing.item.name}을 반환합니다. 등록 수수료는 반환되지 않습니다.`,attachment:{gold:0,item:listing.item}});queueMarketSave();io.to(p.id).emit('systemMessage','경매 등록을 취소했습니다. 물품은 우편으로 반환됩니다.');});
  socket.on('auctionBuy',listingId=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;processMarketExpiry();if(p.zone!=='field'||!townAt(p.x,p.y))return io.to(p.id).emit('systemMessage','경매장 구매는 마을 안에서만 가능합니다.');const idx=market.listings.findIndex(x=>x.id===listingId);if(idx<0)return io.to(p.id).emit('systemMessage','이미 판매되었거나 만료된 물품입니다.');const listing=market.listings[idx];if(listing.sellerClientId===p.clientId)return io.to(p.id).emit('systemMessage','자신의 물품은 구매할 수 없습니다.');if(p.gold<listing.price)return io.to(p.id).emit('systemMessage','골드가 부족합니다.');market.listings.splice(idx,1);p.gold-=listing.price;const tax=Math.max(1,Math.round(listing.price*AUCTION_TAX)),sellerGold=listing.price-tax;deliverMail(p.clientId,{from:'에테르 경매장',title:'경매 구매 물품',body:`${listing.sellerName} 님에게서 구매한 장비입니다.`,attachment:{gold:0,item:listing.item}});deliverMail(listing.sellerClientId,{from:'에테르 경매장',title:'경매 판매 완료',body:`${listing.item.name}이 ${listing.price}G에 판매되었습니다. 거래세 ${tax}G가 차감되었습니다.`,attachment:{gold:sellerGold,item:null}});market.stats.taxes+=tax;market.stats.volume+=listing.price;market.stats.sales++;market.history.push({id:listing.id,item:listing.item,price:listing.price,sellerClientId:listing.sellerClientId,buyerClientId:p.clientId,soldAt:Date.now()});if(market.history.length>300)market.history=market.history.slice(-300);queueMarketSave();savePlayer(p);progressQuest(p,'auctionBuy');io.to(p.id).emit('systemMessage',`경매 구매 완료! ${listing.item.name}이 우편으로 도착했습니다.`);});
  socket.on('mailRead',mailId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const m=(p.mailbox||[]).find(x=>x.id===mailId);if(!m)return;m.read=true;savePlayer(p);});
  socket.on('mailClaim',mailId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const m=(p.mailbox||[]).find(x=>x.id===mailId);if(!m||m.claimed)return;if(m.attachment?.item&&p.inventory.length>=MAX_INVENTORY)return io.to(p.id).emit('systemMessage','인벤토리 공간이 부족합니다.');if(m.attachment?.gold)p.gold+=m.attachment.gold;if(m.attachment?.item)p.inventory.push(m.attachment.item);m.claimed=true;m.read=true;const got=[];if(m.attachment?.gold)got.push(`${m.attachment.gold}G`);if(m.attachment?.item)got.push(m.attachment.item.name);savePlayer(p);progressQuest(p,'mailClaim');io.to(p.id).emit('systemMessage',`우편 첨부 수령: ${got.join(' + ')||'첨부 없음'}`);});
  socket.on('mailDelete',mailId=>{const p=worldForSocket(socket)?.players.get(socket.id);if(!p)return;const idx=(p.mailbox||[]).findIndex(x=>x.id===mailId);if(idx<0)return;const m=p.mailbox[idx];if(!m.claimed&&(m.attachment?.gold||m.attachment?.item))return io.to(p.id).emit('systemMessage','첨부물을 먼저 수령하세요.');p.mailbox.splice(idx,1);savePlayer(p);});
  socket.on('sendMail',data=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;if(p.zone!=='field'||!townAt(p.x,p.y))return io.to(p.id).emit('systemMessage','우편 발송은 마을 안에서만 가능합니다.');const targetCid=findClientIdByName(data?.to);if(!targetCid)return io.to(p.id).emit('systemMessage','받는 캐릭터를 찾지 못했습니다.');if(targetCid===p.clientId)return io.to(p.id).emit('systemMessage','자기 자신에게는 일반 우편을 보낼 수 없습니다.');const gold=Math.max(0,Math.min(1000000,Math.floor(Number(data?.gold)||0))),itemId=String(data?.itemId||''),item=itemId?p.inventory.find(i=>i.id===itemId):null;const postage=MAIL_POSTAGE+Math.floor(gold*.01)+(item?25:0);if(p.gold<gold+postage)return io.to(p.id).emit('systemMessage',`발송에 ${gold+postage}G가 필요합니다. (첨부 ${gold}G + 우편료 ${postage}G)`);p.gold-=gold+postage;if(item)p.inventory=p.inventory.filter(i=>i.id!==item.id);market.stats.postage+=postage;queueMarketSave();deliverMail(targetCid,{from:p.name,title:cleanText(data?.title,40)||`${p.name}의 우편`,body:cleanText(data?.body,180),attachment:{gold,item:item||null}});savePlayer(p);io.to(p.id).emit('systemMessage',`우편 발송 완료 · 우편료 ${postage}G`);});
  socket.on('chat',msg=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(!p)return;const text=cleanText(msg,120);if(!text)return;if(text.startsWith('/g ')){const g=guildForPlayer(p);if(!g)return io.to(p.id).emit('systemMessage','길드에 가입되어 있지 않습니다.');const body=text.slice(3).trim();if(!body)return;for(const cid of Object.keys(g.members)){const live=onlinePlayerByClientId(cid)?.p;if(live)io.to(live.id).emit('guildChat',{name:p.name,text:body});}return;}if(text.startsWith('/w ')){const rest=text.slice(3).trim(),space=rest.indexOf(' ');if(space<1)return io.to(p.id).emit('systemMessage','사용법: /w 닉네임 내용');const name=rest.slice(0,space),body=rest.slice(space+1).trim(),target=Array.from(world.players.values()).find(x=>x.name===name);if(!target)return io.to(p.id).emit('systemMessage','해당 닉네임의 온라인 플레이어를 찾지 못했습니다.');io.to(target.id).emit('whisper',{from:true,name:p.name,clientId:p.clientId,text:body});io.to(p.id).emit('whisper',{from:false,name:target.name,clientId:target.clientId,text:body});return;}for(const q of world.players.values())if(q.zone===p.zone)io.to(q.id).emit('chat',{name:p.name,text});});
  socket.on('disconnect',()=>{const world=worldForSocket(socket),p=world?.players.get(socket.id);if(socket.data.characterId&&activeCharacterSockets.get(socket.data.characterId)===socket.id)activeCharacterSockets.delete(socket.data.characterId);if(!world||!p)return;saveGuildMemberSnapshot(p);cancelMatchFor(world,p);savePlayer(p);serviceDb.touchCharacter(p.clientId,p.serverId||world.code);if(p.tradeId)cancelTrade(world,world.trades.get(p.tradeId),'상대가 접속을 종료해 거래가 취소되었습니다.');removeFromParty(world,p);world.players.delete(socket.id);io.to(world.code).emit('systemMessage',`${p.name} 님이 나갔습니다.`);if(world.players.size===0)setTimeout(()=>{const w=worlds.get(world.code);if(w&&w.players.size===0)worlds.delete(world.code);},60000);});
});

function updatePetSupport(world,p,now){const pet=activePet(p),d=pet&&PET_DEFS[pet.type];if(!pet||!d||p.hp<=0)return;if(now-(p.petLastAttack||0)>=Math.max(1300,2700-pet.level*25)){let target=null,best=300*300;for(const m of activeMonsters(world,p)){const ds=dist2(p,m);if(ds<best){best=ds;target=m;}}if(target){p.petLastAttack=now;const dmg=Math.max(1,Math.round(p.attack*d.attackMul*(1+(pet.level-1)*.025)));emitZone(world,p.zone,'petAttack',{sourceId:p.id,petType:pet.type,x:p.x,y:p.y,targetX:target.x,targetY:target.y});hitMonster(world,p,target,dmg,false,now);}}
  if(pet.type==='sproutSpirit'&&now-(p.petLastHeal||0)>15000&&p.hp>0&&p.hp<p.maxHp*.75){p.petLastHeal=now;const heal=Math.round(p.maxHp*(.035+pet.level*.001));p.hp=Math.min(p.maxHp,p.hp+heal);io.to(p.id).emit('systemMessage',`${pet.name}의 치유: HP +${heal}`);}}
function updateWorld(world,dt){
  const now=Date.now();if(now>=world.shopRestockAt)refreshShop(world);executePatterns(world,now);updateDungeonInstances(world,now);updateFieldEvent(world,now);updateRegionalIncident(world,now);updateLivingNpcs(world,dt,now);processMatchQueues(world,now);const nightMul=worldTimeInfo(world,now).isNight?1.08:1;
  for(const p of world.players.values()){
    if(p.hp<=0)continue;processStatuses(world,p,true,now);if(p.hp<=0)continue;let dx=hasStatus(p,'stun',now)?0:(p.input.right?1:0)-(p.input.left?1:0),dy=hasStatus(p,'stun',now)?0:(p.input.down?1:0)-(p.input.up?1:0);const preHazards=p.zone==='field'?fieldHazardsAt(p.x,p.y,now,world):[],ice=preHazards.find(h=>h.kind==='ice');if(ice){if(dx||dy){const len=Math.hypot(dx,dy)||1,ix=dx/len,iy=dy/len;p.iceVX=(p.iceVX||ix)*.76+ix*.24;p.iceVY=(p.iceVY||iy)*.76+iy*.24;const il=Math.hypot(p.iceVX,p.iceVY)||1;dx=p.iceVX/il;dy=p.iceVY/il;}else if(Math.hypot(p.iceVX||0,p.iceVY||0)>.06){dx=p.iceVX;dy=p.iceVY;p.iceVX*=.91;p.iceVY*=.91;}}else{p.iceVX=0;p.iceVY=0;}if(dx||dy){const len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;const hazardMul=preHazards.some(h=>h.kind==='sandstorm')?.78:ice?1.12:1,statusMul=hasStatus(p,'freeze',now)?.60:1,mountMul=p.mounted&&MOUNT_DEFS[p.activeMountId]?MOUNT_DEFS[p.activeMountId].speed:1,actionMul=now<(p.actionLockUntil||0)?0.58:1,mult=(now<p.dashUntil?2.7:1)*statusMul*mountMul*actionMul*hazardMul,zc=zoneConfig(p.zone,world);moveWithCollision(p,dx*p.speed*mult,dy*p.speed*mult,dt,zc,world);if(Math.abs(dx)>Math.abs(dy))p.facing=dx>0?'right':'left';else p.facing=dy>0?'down':'up';if(p.zone.startsWith('dungeon:')){const inst=world.dungeons.get(p.zone.slice(8));if(inst?.type==='forest'&&!inst.completed){const gate=inst.roomStage===1?650:inst.eventPending?760:inst.roomStage===2?1290:null;if(gate)p.x=Math.min(p.x,gate);}}const moved=Math.hypot(p.x-(p.tutorialLastX??p.x),p.y-(p.tutorialLastY??p.y));if(moved>0){progressFirstHour(p,'move',{distance:moved});p.tutorialLastX=p.x;p.tutorialLastY=p.y;}}
    if(p.zone==='field'){p.lastFieldHazardAt=p.lastFieldHazardAt||{};for(const h of fieldHazardsAt(p.x,p.y,now,world)){if(!['collapse','lava'].includes(h.kind))continue;const cd=h.kind==='lava'?900:1250;if(now-(p.lastFieldHazardAt[h.id]||0)<cd)continue;p.lastFieldHazardAt[h.id]=now;const dmg=Math.max(h.kind==='lava'?8:5,Math.round(p.maxHp*(h.kind==='lava'?.055:.035)));damagePlayer(world,p,dmg,h.name);if(h.kind==='lava'&&p.hp>0)applyPlayerStatus(p,'burn',2800,Math.max(2,dmg*.10),h.name);}}
    if(p.zone==='field'&&isTown(p.x,p.y)&&p.hp<p.maxHp&&now-(p.lastTownHeal||0)>=1000){p.lastTownHeal=now;p.hp=Math.min(p.maxHp,p.hp+Math.max(1,Math.round(p.maxHp*.04)));}
    checkWorldDiscovery(p,now);
    updatePetSupport(world,p,now);
  }
  for(const m of world.monsters.values()){
    const cfg=MONSTER_DEFS[m.type];if(m.hp<=0){if(now>=m.respawnAt&&m.respawnAt<Number.MAX_SAFE_INTEGER){if(m.type==='raidDragon'){m.x=1330;m.y=550;m.damageBy={};m.phase=1;m.lastPattern=0;}else if(m.type==='celestialTitan'){m.x=1670;m.y=625;m.damageBy={};m.phase=1;m.lastPattern=0;}else if(m.zone==='field'){const pos=fieldRandomSpawn(m.type);m.x=pos.x;m.y=pos.y;m.homeX=pos.x;m.homeY=pos.y;}m.hp=m.maxHp;m.statuses={};m.breakGauge=0;m.brokenUntil=0;m.lastBreakHit=0;}continue;}processStatuses(world,m,false,now);if(m.hp<=0)continue;if(MONSTER_DEFS[m.type]?.boss&&m.breakGauge>0&&now-(m.lastBreakHit||0)>4000&&now>=(m.brokenUntil||0))m.breakGauge=Math.max(0,m.breakGauge-(m.breakMax||0)*.055*dt);if(now<(m.brokenUntil||0))continue;updateRaidBoss(world,m,now);updateWeeklyRaidBoss(world,m,now);updateStarterBoss(world,m,now);updateForestWardenBoss(world,m,now);const fieldArena=m.zone==='field'&&cfg.boss?FIELD_ARENAS.find(a=>a.bossType===m.type):null;if(fieldArena){const hd=Math.hypot(m.x-fieldArena.x,m.y-fieldArena.y);if(hd>fieldArena.r*.92){const hx=fieldArena.x-m.x,hy=fieldArena.y-m.y,hn=Math.hypot(hx,hy)||1;moveWithCollision(m,hx/hn*m.speed*1.15,hy/hn*m.speed*1.15,dt,zoneConfig(m.zone,world),world);continue;}}let target=null,best=(cfg.boss?560:390)**2;for(const p of world.players.values()){if(p.zone!==m.zone||p.hp<=0||(p.zone==='field'&&isTown(p.x,p.y)))continue;if(fieldArena&&Math.hypot(p.x-fieldArena.x,p.y-fieldArena.y)>fieldArena.r+85)continue;const d=dist2(m,p);if(d<best){best=d;target=p;}}if(!target)continue;const dx=target.x-m.x,dy=target.y-m.y,d=Math.hypot(dx,dy)||1,staggered=now<(m.staggerUntil||0),phaseMul=m.type==='raidDragon'?(m.phase===3?1.28:m.phase===2?1.12:1):m.type==='celestialTitan'?(m.phase===3?1.35:m.phase===2?1.16:1):1,statusMul=hasStatus(m,'freeze',now)?.55:1,stunned=hasStatus(m,'stun',now);if(!stunned&&!staggered&&d>m.radius+PLAYER_RADIUS+8){moveWithCollision(m,dx/d*m.speed*phaseMul*statusMul,dy/d*m.speed*phaseMul*statusMul,dt,zoneConfig(m.zone,world),world);}else if(!stunned&&!staggered&&now-m.lastAttack>(cfg.boss?760:900)){m.lastAttack=now;if(Math.random()<(cfg.boss?.58:.20))emitZone(world,m.zone,'monsterVoice',{type:m.type,x:m.x,y:m.y,boss:!!cfg.boss});damagePlayer(world,target,m.attack*phaseMul*(m.zone==='field'?nightMul:1),cfg.name);if(target.hp>0){if(['emberling','magmaTitan','raidDragon'].includes(m.type)&&Math.random()<.35)applyPlayerStatus(target,'burn',4500,m.attack*.10,cfg.name);else if(m.type==='cultist'&&Math.random()<.35)applyPlayerStatus(target,'poison',5500,m.attack*.08,cfg.name);else if(['skeleton','forestWarden'].includes(m.type)&&Math.random()<.18)applyPlayerStatus(target,'stun',750,1,cfg.name);}}
  }
  for(const[id,d]of world.drops){if(now>=d.expiresAt){world.drops.delete(id);continue;}for(const p of world.players.values()){if(p.zone!==d.zone||p.hp<=0||(d.ownerId&&d.ownerId!==p.id))continue;const pd=petDefFor(p),pet=activePet(p),lootRadius=pet&&pd?pd.lootRadius+pet.level*2:38;if(dist2(d,p)>=lootRadius**2)continue;if(d.kind==='potion'){p.potions=Math.min(99,p.potions+1);world.drops.delete(id);savePlayer(p);io.to(p.id).emit('systemMessage','회복 물약 +1 획득');break;}if(d.kind==='item'){if(!addItem(p,d.item)){io.to(p.id).emit('systemMessage','인벤토리가 가득 차 장비를 줍지 못했습니다.');break;}world.drops.delete(id);savePlayer(p);io.to(p.id).emit('systemMessage',`${RARITIES[d.item.rarity].name} 장비 획득: ${d.item.name}`);break;}}}
  for(const[id,inst]of world.dungeons){const zone='dungeon:'+id,occupied=Array.from(world.players.values()).some(p=>p.zone===zone);if(!occupied&&now-inst.createdAt>60000){for(const[mid,mob]of world.monsters)if(mob.zone===zone)world.monsters.delete(mid);for(const[did,d]of world.drops)if(d.zone===zone)world.drops.delete(did);world.dungeons.delete(id);}}
  for(const[id,inst]of Array.from(world.explorations.entries())){const occupied=Array.from(world.players.values()).some(p=>p.zone===inst.zone);if(!occupied&&now-inst.createdAt>45000){for(const[mid,mob]of Array.from(world.monsters))if(mob.zone===inst.zone)world.monsters.delete(mid);world.explorations.delete(id);}}
  for(const[id,inst]of Array.from(world.towers.entries())){const occupied=Array.from(world.players.values()).some(p=>p.zone===inst.zone);if(!occupied&&now-inst.createdAt>45000){for(const[mid,mob]of Array.from(world.monsters))if(mob.zone===inst.zone)world.monsters.delete(mid);world.towers.delete(id);}}
  for(const[guildId,inst]of Array.from(world.guildRaids.entries())){const occupied=Array.from(world.players.values()).some(p=>p.zone===inst.zone);if(!occupied&&now-inst.createdAt>60000){for(const[mid,mob]of Array.from(world.monsters))if(mob.zone===inst.zone)world.monsters.delete(mid);world.guildRaids.delete(guildId);}}
  for(const trade of Array.from(world.trades.values()))if(now-trade.createdAt>180000)cancelTrade(world,trade,'거래 시간이 초과되어 취소되었습니다.');
  if(now-world.lastStateAt>=1000/STATE_RATE){world.lastStateAt=now;for(const p of world.players.values())io.to(p.id).emit('state',serializeFor(world,p));}
}

let last=Date.now(),lastMarketSweep=0,lastAutosave=0;setInterval(()=>{const now=Date.now(),dt=Math.min(.05,(now-last)/1000);last=now;if(now-lastMarketSweep>5000){lastMarketSweep=now;processMarketExpiry(now);processMaterialMarketExpiry(now);}if(now-lastAutosave>30000){lastAutosave=now;for(const world of worlds.values())for(const p of world.players.values())savePlayer(p);flushSavesNow();}for(const world of worlds.values())updateWorld(world,dt);},1000/TICK_RATE);
server.listen(PORT,'0.0.0.0',()=>console.log(`Aether Online RPG v${SERVICE_VERSION} running on http://localhost:${PORT} · SQLite ${serviceDb.DB_PATH}`));
function gracefulShutdown(){try{flushSavesNow();serviceDb.setState('guilds',guilds);serviceDb.setState('market',market);serviceDb.close();}catch(e){console.error('shutdown save failed:',e.message);}process.exit(0);}
process.on('SIGINT',gracefulShutdown);process.on('SIGTERM',gracefulShutdown);
