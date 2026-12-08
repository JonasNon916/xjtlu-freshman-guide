import sipPreview from '../../assets/campus-reference/sip-campus-map-march-2026.png';
import sipOriginal from '../../assets/campus-reference/sip-campus-map-march-2026.pdf?url';
import taicangOriginal from '../../assets/campus-reference/taicang-campus-map.png';

const sip = {
  url: sipPreview,
  originalUrl: sipOriginal,
  width: 2417,
  height: 2213,
  name: '西浦工业园区校园地图 · 2026 年 3 月',
  medium: 'pdf',
};

const references = {
  north: {
    ...sip,
    crop: [718, 790, 1207, 708],
    focusAliases: { ADMIN: 'BB-CB' },
    markerNotes: {
      ADMIN: {
        text: '一站式学生服务中心在中心楼。校方学生事务办公室页面标注为 117E。',
        source: 'https://www.xjtlu.edu.cn/zh/professional-services/student-affairs-office',
      },
    },
  },
  south: { ...sip, crop: [953, 1502, 1008, 653] },
  'sip-north': { ...sip, crop: [574, 340, 340, 430] },
  taicang: {
    url: taicangOriginal,
    originalUrl: taicangOriginal,
    width: 1485,
    height: 1100,
    name: '西浦创业家学院（太仓）校园地图',
    medium: 'png',
    crop: [463, 105, 861, 899],
    markerNotes: {
      'TC-LIB': { text: '原图标注图书馆位于 D 栋 1–2 层。' },
      'TC-MAKER': { text: '原图将浦创汇与创新工场标注在 C 栋。' },
    },
  },
};

export function referenceForCampus(id) {
  return Object.hasOwn(references, id) ? references[id] : null;
}
