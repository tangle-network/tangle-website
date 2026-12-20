// Follow the six bends in the Control Room painting to the foot of the ticket.
// Keep the light in image coordinates, even when a phone crops the left wall.
const leads = [
  'M1046 633 C1045 697 746 660 748 789 Q748 828 783 887',
  'M1068 633 C1065 710 776 662 782 782 Q786 828 828 887',
  'M1090 634 C1087 706 807 670 809 766 Q810 825 870 887',
  'M1137 635 C1135 716 871 669 871 764 Q871 814 953 887',
  'M1176 634 C1185 740 936 672 932 763 Q930 814 1068 887',
  'M1194 632 C1207 740 984 694 981 762 Q980 812 1177 887',
];

export default function ControlRoom({active}: {active: number}) {
  return <div className="control-room">
    <div className="operator" aria-hidden="true">
      <div className="operator-canvas">
        <img src="/images/switchyard/control-room.webp" width="1774" height="887" alt="" loading="lazy"/>
        <svg className="yard-trace" viewBox="0 0 1774 887">
          {leads.map((d, index) => <path key={d} d={d} data-lit={active === index || undefined}
            style={{animationDelay: -index * .37 + 's'}}/>)}
          {[[782,181],[834,187],[654,303],[1293,275],[1696,26]].map(([cx,cy]) =>
            <circle key={cx} cx={cx} cy={cy} r="4"/>)}
        </svg>
      </div>
    </div>
    <div className="wrap">
      <div className="operator-copy">
        <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
        <p className="lead">Give each agent its own skills, tools and Tangle sandbox.</p>
      </div>
    </div>
  </div>;
}
