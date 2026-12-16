import type { ShuangpinScheme } from '../schemes/types';

export type CampCategory = 'mixed' | 'nasal' | 'retroflex' | 'nlfh' | 'scheme_keys';

export interface ArticleItem {
  title: string;
  focus: string;
  text: string;
}

export const CAMP_META: { id: CampCategory; label: string }[] = [
  { id: 'mixed', label: '综合摸底' },
  { id: 'nasal', label: '前后鼻音' },
  { id: 'retroflex', label: '平翘舌' },
  { id: 'nlfh', label: 'n/l & f/h' },
  { id: 'scheme_keys', label: '方案盲区' }
];

export const PRESET_CORPUS: Record<CampCategory, ArticleItem[]> = {
  mixed: [
    {
      title: '综合摸底 · 晨间山谷漫步',
      focus: '全维度语音与双拼键位盲区扫描',
      text: '清晨阳光照进宁静的山谷，春风轻轻吹拂着青青的草地。老牛在田野间慢慢行走，远处的城市传来了清脆的钟声。我们整理好行装，沿着蜿蜒的小路继续向前出发。'
    },
    {
      title: '综合摸底 · 深夜书房随笔',
      focus: '高频易混声韵母与全盲打节奏测试',
      text: '窗外下着淅淅沥沥的小雨，台灯在书桌上投下一圈温暖的光晕。翻开泛黄的笔记本，记录下今天思考的几个重要问题，保持专注才能把复杂的事情理顺。'
    },
    {
      title: '综合摸底 · 机场候机见闻',
      focus: '前后鼻音与平翘舌交替高频组合',
      text: '广播里正在播报飞往南方城市的航班信息，大厅里人来人往却井然有序。旅客们提着轻便的行李箱穿过长廊，阳光透过巨大的玻璃幕墙洒满整个候机厅。'
    },
    {
      title: '综合摸底 · 老街茶馆午后',
      focus: '双拼跨排按键与常见模糊音混合',
      text: '午后的老街格外安静，茶馆里飘出阵阵清香。几位老友围坐在木桌旁聊天喝茶，窗外的梧桐树叶随风沙沙作响，时光仿佛在这里放慢了脚步。'
    }
  ],
  nasal: [
    {
      title: '前后鼻音特训 · 江南春夜',
      focus: '重点攻克 in/ing · en/eng · an/ang 切换',
      text: '今晚的星空格外明亮，清凉的晚风吹过安静的庭院。年轻的工程师正在认真检查新的程序版本，确保明天的项目能够顺利上线。'
    },
    {
      title: '前后鼻音特训 · 金融中心晨会',
      focus: '高频声旁「青/正/成/分/今」对比训练',
      text: '清晨九点，金融中心的会议室里已经坐满了精英。大家针对今年的市场行情进行了深入分析，最终制定出一份严谨而清晰的运营方案。'
    },
    {
      title: '前后鼻音特训 · 森林露营记',
      focus: '易混词「真/正、进/经、反/放」密集强化',
      text: '帐篷搭在茂密的松林边缘，篝火映红了每个人的脸庞。远方山顶的繁星闪烁不停，大家静静倾听着虫鸣与山泉流淌的声音，心情无比放松。'
    },
    {
      title: '前后鼻音特训 · 陶瓷工坊匠心',
      focus: '复杂声母配前后鼻音连击',
      text: '匠人双手捧起温润的青瓷坯体，神情专注地调整着转盘速度。经过千百次反复试验与烧制，这件造型灵动的作品终于呈现出晶莹的光泽。'
    }
  ],
  retroflex: [
    {
      title: '平翘舌特训 · 制造车间巡检',
      focus: '重点攻克 z/zh · c/ch · s/sh 转换',
      text: '这座现代化的智能制造工厂正在高速运转。工程师仔细检查着每一处传感器装置，确保整条生产线在十小时内保持零失误输出。'
    },
    {
      title: '平翘舌特训 · 城市书店一角',
      focus: '高频平翘舌连续交替词组',
      text: '周末的下午，不少读者坐在书店角落里静静阅读。书架上整齐排列着历史传记与自然科学著作，窗外车水马龙丝毫没有打扰这里的宁静。'
    },
    {
      title: '平翘舌特训 · 厨房烟火日常',
      focus: '日常高频动词与名词平翘舌辨析',
      text: '厨师熟练地切好新鲜食材，热锅下油爆炒出诱人的香气。灶台上的砂锅正咕嘟咕嘟冒着热气，一桌色香味俱全的家常菜很快就端上了餐桌。'
    },
    {
      title: '平翘舌特训 · 山川摄影采风',
      focus: '翘舌声母键肌肉记忆巩固',
      text: '摄影师背着沉重的三脚架登上山顶，等待日出时分的第一缕曙光。云海在脚下翻涌舒展，快门声清脆地记录下这壮丽而真实的瞬间。'
    }
  ],
  nlfh: [
    {
      title: 'n/l & f/h 特训 · 南方湖畔之旅',
      focus: '重点攻克 n/l 鼻边音与 f/h 唇齿音混淆',
      text: '南方的湖畔风景如画，微风拂过绿色的柳枝，泛起层层波浪。老农划着小船穿过荷花丛，岸边的旅人纷纷拿起相机留念。'
    },
    {
      title: 'n/l & f/h 特训 · 航班飞行日志',
      focus: '高频词「南/兰、飞/灰、化/发、年/连」对比',
      text: '飞机缓缓爬升穿过厚厚的云层，舷窗外是一片灿烂的蓝天。乘务员微笑着为旅客送上热茶与毛毯，温暖的服务让漫长的飞行变得十分舒适。'
    },
    {
      title: 'n/l & f/h 特训 · 花园暖房养护',
      focus: '易混声母快速切换节奏训练',
      text: '花房里摆满了各式各样的兰花与多肉植物，阳光透过玻璃顶棚均匀洒下。园丁每天按时浇水松土，悉心呵护着每一株嫩绿的新芽。'
    },
    {
      title: 'n/l & f/h 特训 · 乡村年货集市',
      focus: '生活高频词汇集中纠偏',
      text: '腊月里的集市热闹非凡，红灯笼挂满了街道两旁。乡亲们忙着挑选新鲜的水果和干货，欢声笑语回荡在寒冷却充满希望的空气里。'
    }
  ],
  scheme_keys: [
    {
      title: '方案盲区特训 · 远洋航行日志',
      focus: '专项强化 üe · uai/ing · uang/iang · ong/iong 复合韵母',
      text: '明亮的月光洒在宽广的海面上，远洋货轮正朝着既定航向破浪前行。船员们轮流值班观察罗盘与气象云图，共同守护着这段漫长的航程。'
    },
    {
      title: '方案盲区特训 · 校园科技竞赛',
      focus: '高频复杂韵母键位映射强化',
      text: '全国大学生机器人竞赛在体育馆隆重举行，来自各地的优秀团队同台竞技。队员们沉着冷静地调试程序，精准完成了每一项高难度挑战。'
    },
    {
      title: '方案盲区特训 · 雪夜铁路站点',
      focus: '复合韵母与跨排键位组合训练',
      text: '大雪纷飞的夜晚，北方小站的信号灯在寒风中闪烁着微光。列车准点停靠在站台旁，旅客们裹紧大衣快步走下车厢，奔向温暖的灯光。'
    },
    {
      title: '方案盲区特训 · 博物馆文物修复',
      focus: '全键盘韵母分布平衡练习',
      text: '修复师戴着白手套，在柔和的冷光源下仔细清理青铜器表面的锈迹。每一道古老的纹路都承载着岁月的记忆，需要极大的耐心与专业功底。'
    }
  ]
};

export function formatFocusForScheme(
  cat: CampCategory,
  baseFocus: string,
  scheme: ShuangpinScheme
): string {
  if (cat === 'retroflex') {
    const zh = scheme.initials.zh.toUpperCase();
    const ch = scheme.initials.ch.toUpperCase();
    const sh = scheme.initials.sh.toUpperCase();
    return `${baseFocus}（当前方案：zh→${zh} · ch→${ch} · sh→${sh}）`;
  }
  if (cat === 'scheme_keys') {
    const ue = scheme.finals.ue.toUpperCase();
    const ing = scheme.finals.ing.toUpperCase();
    const uang = scheme.finals.uang.toUpperCase();
    const ong = scheme.finals.ong.toUpperCase();
    return `${scheme.name}盲区强化：üe(${ue}) · ing(${ing}) · uang(${uang}) · ong(${ong})`;
  }
  return baseFocus;
}
