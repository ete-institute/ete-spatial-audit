/* ÉTÈ port node: the infrastructure a port site depends on, and the rules that apply there, each tied to a
   control-loop layer (layers-framework.js). Positions are local metres on the site grid (basemaps.js origin).
   Every item says whether it is sourced or assumed; assumed items are placeholders to confirm with the port. */
const PORT_NODE = {
  bcn: {
    infra: [
      {id: 'cls', kind: 'cable', layer: 'record', at: [4477, 6177], sourced: true,
       label: ['Barcelona Cable Landing Station · 2Africa', '巴塞罗那海缆登陆站 · 2Africa'],
       note: ['AFR-IX Telecom, Carrer de Ramon Viñas 4, Sant Adrià de Besòs; 7.6 km at grid bearing 36°. The 2Africa cable landed here in 2022. The route from the port to the station is not known, so none is drawn.',
              'AFR-IX Telecom，圣阿德里亚-德贝索斯；网格方位 36°，距离 7.6 公里。2Africa 海缆于 2022 年在此登陆。港口至该站的路由未知，故不绘制。'],
       src: [['PeeringDB facility 9670', 'https://www.peeringdb.com/fac/9670'], ['DCD, 2022', 'https://datacenterdynamics.com/en/news/barcelona-cable-landing-station-goes-live-receives-2africa-cable']]},
      {id: 'gnss', kind: 'satellite', layer: 'perception', sourced: false,
       label: ['GNSS position fix', 'GNSS 定位'],
       note: ['Assumed: each surface vessel reports a satellite position fix. Which constellations and corrections the trial uses is to be confirmed.',
              '假设：每艘水面无人艇上报卫星定位。所用星座与差分改正待确认。']},
      {id: 'mast', kind: 'telemetry', layer: 'perception', at: [60, 440], sourced: false,
       label: ['5G telemetry (position assumed)', '5G 遥测（位置为假设）'],
       note: ['The port has trialled 5G-connected water drones with Orange. Where the radio sits is not public, so this mast is a placeholder.',
              '港口曾与 Orange 试验 5G 联网水上无人机。基站位置未公开，此处为占位。'],
       src: [['Orange, 2025', 'https://www.orange.es/static/pdf/2025.04.02_Port-Barcelona_prueba-drones.pdf']]},
      {id: 'pnoa', kind: 'aerial', layer: 'world', sourced: true,
       label: ['PNOA orthophoto, 1 m', 'PNOA 正射影像，1 米'],
       note: ['Instituto Geográfico Nacional, CC BY 4.0: the ground image under the site.', '国家地理研究所，CC BY 4.0：场地底图。']},
      {id: 'emod', kind: 'survey', layer: 'world', sourced: true,
       label: ['EMODnet seabed and land heights', 'EMODnet 海底与陆地高程'],
       note: ['EMODnet Digital Terrain Model, CC BY 4.0, about 115 m cells; inside Port Vell it draws on the survey SPAIHM_MDT_MEDBARM. Drawn as the seabed on the cut edges and the terrain around the map.',
              'EMODnet 数字地形模型，CC BY 4.0，约 115 米网格；老港内采用 SPAIHM_MDT_MEDBARM 测量。绘于剖切边缘的海底与地图周边地形。'],
       src: [['EMODnet Bathymetry', 'https://emodnet.ec.europa.eu/en/bathymetry']]},
    ],
    rules: [
      {layer: 'mandate', rule: ['5th Strategic Plan 2026–2030 sets the port’s goals, including halving greenhouse gas emissions against 2017.', '第五期战略规划 2026–2030 设定港口目标，包括温室气体排放较 2017 年减半。'],
       src: ['Port de Barcelona', 'https://www.portdebarcelona.cat/en/5th-strategic-plan-2026-2030']},
      {layer: 'authorise', rule: ['On port public land, only activities consistent with port uses are allowed; the port’s use delimitation (DEUP) says where each use goes.', '港口公共用地上仅允许与港口用途相符的活动；港口用途划定（DEUP）规定各用途的位置。'],
       src: ['Real Decreto Legislativo 2/2011, Art. 69 and 72', 'https://www.boe.es/buscar/act.php?id=BOE-A-2011-16467']},
      {layer: 'authorise', rule: ['ZAL Port: a 260 ha logistics activities area tied to port traffic, planned through the Port Strategic Plan and detailed planning of the ZAL and Port Vell.', 'ZAL 港：与港口运输相关的 260 公顷物流活动区，通过港口战略规划及 ZAL 与老港详细规划进行规划。'],
       src: ['Àrea Metropolitana de Barcelona', 'https://www.amb.cat/en/web/desenvolupament-socioeconomic/arees-de-desenvolupament/delta-del-llobregat/port']},
      {layer: 'authorise', rule: ['Drone flights in port airspace need the Port Authority’s prior permission, within the zones agreed with the aviation authorities.', '港口空域内的无人机飞行须事先获得港务局许可，并在与航空主管部门约定的区域内进行。'],
       src: ['Port de Barcelona: drones', 'https://www.portdebarcelona.cat/en/know-port/access-and-transport/drones']},
      {layer: 'envelope', rule: ['Machinery Regulation (EU) 2023/1230 applies from 20 January 2027 to machinery placed on the market, including autonomous mobile machinery used in terminals and logistics warehouses.', '机械法规 (EU) 2023/1230 自 2027 年 1 月 20 日起适用于投放市场的机械，包括码头与物流仓库中的自主移动机械。'],
       src: ['EUR-Lex', 'https://eur-lex.europa.eu/eli/reg/2023/1230/oj']},
      {layer: 'envelope', rule: ['Driverless industrial trucks in warehouses and terminals: ISO 3691-4 sets their safety requirements and verification.', '仓库与码头中的无人驾驶工业车辆：ISO 3691-4 规定其安全要求与验证。'],
       src: ['ISO 3691-4', 'https://www.iso.org/standard/70660.html']},
      {layer: 'oversight', rule: ['IMO MASS Code for autonomous ships: voluntary from 1 July 2026, mandatory targeted for 1 January 2032.', 'IMO 自主船舶规则：自 2026 年 7 月 1 日起自愿适用，目标于 2032 年 1 月 1 日强制实施。'],
       src: ['IMO MSC 111', 'https://www.imo.org/en/mediacentre/meetingsummaries/pages/temporary-msc-111.aspx']},
      {layer: 'recovery', rule: ['EU AI Act high-risk obligations for AI in critical infrastructure (Annex III) apply from 2 December 2027, as amended by the Digital Omnibus.', '欧盟人工智能法案中关键基础设施（附件三）高风险义务自 2027 年 12 月 2 日起适用（经数字综合法案修订）。'],
       src: ['AI Act Explorer: Digital Omnibus', 'https://artificialintelligenceact.eu/ai-act-explorer/digital-omnibus/']},
    ],
  },
}
if (typeof window !== 'undefined') window.PORT_NODE = PORT_NODE
if (typeof module !== 'undefined') module.exports = PORT_NODE
