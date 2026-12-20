// The coordinates are in the painted originals. Both layers scale in the
// same frame so the travelling light stays on its cable at every crop.
const scenes = {
  racks: {
    paths: [
      'M-10 853 C275 736 495 727 816 681 S1171 442 1270 427',
      'M142 960 C365 731 785 744 1030 656 S1276 530 1350 316',
    ],
    lamps: [[78,430],[425,479],[663,486],[1493,371],[1550,345],[1587,231],[1609,221]],
  },
  desk: {
    paths: [
      'M720 950 C814 729 1100 629 1309 572 S1366 349 1438 229',
      'M1532 383 C1429 407 1585 556 1378 597 C1050 685 990 843 1538 949',
    ],
    lamps: [[366,277],[28,411],[1157,398],[1229,396],[1266,395]],
  },
  loom: {
    paths: [
      'M520 210 C535 85 736 33 943 81 S1110 199 1337 175 C1440 164 1499 51 1574 48',
      'M1574 243 C1415 207 1354 331 1118 244 S893 82 758 141 Q690 170 686 201',
    ],
    lamps: [],
  },
  blueprint: {
    paths: ['M0 628 C367 824 925 845 1285 775 Q1413 750 1454 681'],
    lamps: [[102,631],[459,739],[823,778],[1184,743],[1464,103]],
  },
  hill: {
    paths: [
      'M116 956 C526 886 483 827 542 754 Q560 733 639 741',
      'M770 629 Q784 579 968 570',
      'M1075 483 Q1052 443 1209 429',
      'M1294 354 Q1277 322 1379 311',
      'M1430 252 Q1407 215 1497 205',
    ],
    lamps: [[626,622],[953,473],[1185,351],[1362,250],[1475,157],[1569,28]],
  },
  exchange: {
    paths: [
      'M0 919 C412 793 990 931 1059 679',
      'M490 960 C946 888 1158 822 1176 695',
    ],
    lamps: [[1154,18],[1258,673]],
  },
  meter: {
    paths: [
      'M841 5 V398 C832 611 1085 503 1193 607 S1474 636 1690 646',
      'M889 6 V408 C892 567 1044 459 1246 573 S1550 588 1680 595',
    ],
    lamps: [[756,291],[166,335],[221,511],[109,545]],
  },
  gate: {
    paths: ['M-2 598 C93 807 648 887 837 796'],
    lamps: [[167,322],[940,792],[1144,778],[1494,792]],
  },
};

export default function Scenery({name}: {name: keyof typeof scenes}) {
  const {paths, lamps} = scenes[name];
  return <div className={'scenery scene-' + name} aria-hidden="true">
    <div className="canvas">
      <img src={'/images/switchyard/' + name + '.webp'} width="1672" height="941" alt="" loading="lazy" />
      <svg viewBox="0 0 1672 941" className="yard-trace">
        {paths.map((path,index) => <path d={path} key={path}
          style={{animationDelay: -index * 0.75 + 's'}}/>)}
        {lamps.map(([cx,cy],index) => <circle key={cx} cx={cx} cy={cy} r="4"
          style={{animationDelay: -index * 0.45 + 's'}}/>)}
      </svg>
    </div>
  </div>;
}

