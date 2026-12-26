import styles from "../study-tree.module.css";

export const TREE_KINDS = ["peach", "orange", "sunflower", "cactus"];
export const TREE_NAMES = { peach: "kindPeach", orange: "kindOrange", sunflower: "kindSunflower", cactus: "kindCactus" };
// A finished tree, for the garden and the seed picker.
export const finishedTree = kind => ({ kind, stage: 4, growth: 1, stageStart: 1, nextAt: null });

// Plant size at the start and end of each stage, so every drop makes it a little bigger.
const SIZES = {
	peach: [[.75, 1.2], [.8, 1.4], [.65, .95], [.74, 1], [1, 1]],
	orange: [[.75, 1.2], [.8, 1.4], [.65, .95], [.74, 1], [1, 1]],
	sunflower: [[.75, 1.2], [.8, 1.4], [.65, .95], [.72, 1], [1, 1]],
	cactus: [[.75, 1.2], [.8, 1.3], [.62, .95], [.74, 1], [1, 1]],
};
// Where buds, flowers or fruit appear, in the order they grow.
const CROWN = [[72, 48], [96, 28], [122, 40], [134, 62], [108, 60], [82, 70], [62, 66], [118, 76]];
const SPOTS = { peach: CROWN, orange: CROWN, sunflower: [], cactus: [[100, 36], [70, 60], [131, 52], [109, 40], [91, 40]] };

const Leaf = ({ x, y, turn, size = 1, fill = "#4caf6d" }) => (
	<path d="M0 0C6-11 20-12 27-4 20 6 8 7 0 0Z" fill={fill} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />
);
const Flower = ({ x, y }) => (
	<g transform={`translate(${x} ${y})`}>
		{[0, 72, 144, 216, 288].map(turn => <circle key={turn} cy="-3.6" r="3.1" fill="#ff9fc0" transform={`rotate(${turn})`} />)}<circle r="2.2" fill="#ffe08a" />
	</g>
);
const Bud = ({ x, y }) => <><circle cx={x} cy={y} r="3.4" fill="#ff9fc0" /><circle cx={x - 1} cy={y - 1} r="1.2" fill="#ffd3e2" /></>;
const Orange = ({ x, y, ripe }) => (
	<><circle cx={x} cy={y} r={ripe ? 6 : 3.8} fill={ripe ? "#ff9428" : "#b9dc5a"} /><circle cx={x - 1.8} cy={y - 1.8} r={ripe ? 1.7 : 1} fill={ripe ? "#ffd29a" : "#e3f2a8"} />
		{ripe && <path d={`M${x} ${y - 5.5}q3-4 6-2-2 3-6 2Z`} fill="#2f7d49" />}</>
);
const Trunk = () => (
	<><path d="M94 116Q97 92 95 74L105 74Q103 92 106 116Z" fill="#8a5a34" />
		<path d="M99 86L82 70M101 82L118 66" stroke="#8a5a34" strokeWidth="4" strokeLinecap="round" />
		<g fill="#3f9a5d"><circle cx="74" cy="62" r="20" /><circle cx="126" cy="62" r="20" /><circle cx="100" cy="66" r="22" /></g>
		<g fill="#4caf6d"><circle cx="84" cy="44" r="20" /><circle cx="116" cy="44" r="20" /><circle cx="100" cy="34" r="19" /></g>
		<g fill="#7ed39a" opacity=".7"><circle cx="90" cy="32" r="7" /><circle cx="112" cy="42" r="6" /><circle cx="76" cy="54" r="5" /></g></>
);

// The flower opens from a closed bud: petals get longer with every drop of the last stage.
function Sunflower({ open }) {
	const petals = (count, length, width, fill, shift) => Array.from({ length: count }, (_, i) => (
		<path key={i} d={`M0 -6Q${width * 1.5} ${-10 - length * .5} 0 ${-10 - length}Q${-width * 1.5} ${-10 - length * .5} 0 -6Z`} fill={fill} transform={`rotate(${i * 360 / count + shift})`} />
	));
	return (
		<><path d="M100 116Q96 90 100 48" stroke="#3f9a5d" strokeWidth="5" fill="none" strokeLinecap="round" />
			<Leaf x={98} y={104} turn={-12} size={1.35} /><Leaf x={98} y={98} turn={-164} size={1.35} fill="#62c283" />
			<Leaf x={98} y={84} turn={-22} size={1.1} fill="#62c283" /><Leaf x={98} y={79} turn={-154} size={1.1} />
			<g transform="translate(100 42)">
				{petals(7, 7, 6, "#3f9a5d", 0)}
				{open > 0 && <>{petals(12, 17 * open, 6, "#f5a623", 15)}{petals(12, 17 * open, 6, "#ffc93c", 0)}</>}
				<circle r="11" fill={open > 0 ? "#7a4a26" : "#62c283"} />
				{open > 0 && <><circle r="7" fill="#5f381b" />{[0, 60, 120, 180, 240, 300].map(turn => <circle key={turn} cy="-9" r="1" fill="#c98a4b" transform={`rotate(${turn})`} />)}</>}
			</g></>
	);
}

const Spines = ({ points }) => <g stroke="#d5f3da" strokeWidth="1.4" strokeLinecap="round">{points.map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y}l-2-2.5M${x} ${y}l2-2.5`} />)}</g>;
function Cactus({ stage }) {
	if (stage === 1) return <><ellipse cx="100" cy="102" rx="14" ry="14" fill="#4caf6d" /><path d="M94 90Q90 102 94 115M106 90Q110 102 106 115" stroke="#3f9a5d" strokeWidth="2" fill="none" /><Spines points={[[100, 97], [100, 106], [90, 102], [110, 102]]} /></>;
	if (stage === 2) return <><rect x="86" y="58" width="28" height="60" rx="14" fill="#4caf6d" /><path d="M95 62V116M105 62V116" stroke="#3f9a5d" strokeWidth="2" /><Spines points={[[100, 72], [100, 86], [100, 100], [90, 79], [110, 79], [90, 94], [110, 94]]} /></>;
	return (
		<><path d="M92 92H78Q70 92 70 84V68M108 84H123Q131 84 131 76V60" stroke="#3f9a5d" strokeWidth="14" fill="none" strokeLinecap="round" />
			<rect x="85" y="38" width="30" height="80" rx="15" fill="#4caf6d" /><path d="M95 43V116M105 43V116" stroke="#3f9a5d" strokeWidth="2" />
			<Spines points={[[100, 54], [100, 68], [100, 82], [100, 98], [90, 61], [110, 61], [90, 75], [110, 75], [70, 76], [131, 68]]} /></>
	);
}

function Plant({ kind, stage, progress }) {
	const grown = Math.floor(progress * (SPOTS[kind].length + 1));
	const spots = stage === 4 ? SPOTS[kind] : stage === 3 ? SPOTS[kind].slice(0, grown) : [];
	const Spot = kind === "orange" ? Orange : stage === 4 ? Flower : Bud;
	if (stage === 0) return <><ellipse cx="100" cy="102" rx="11" ry="8" fill="#b9824f" /><path d="M94 99q5-4 10-1" stroke="#e3b98a" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M100 95Q99 90 103 87" stroke="#4caf6d" strokeWidth="3" fill="none" strokeLinecap="round" /></>;
	return (
		<>
			{kind === "cactus" ? <Cactus stage={stage} />
				: stage === 1 ? <><path d="M100 114Q99 102 100 92" stroke="#3f9a5d" strokeWidth="4" fill="none" strokeLinecap="round" /><Leaf x={100} y={94} turn={-22} /><Leaf x={100} y={94} turn={-152} fill="#62c283" /></>
					: stage === 2 ? <><path d="M100 114Q97 88 101 58" stroke="#3f9a5d" strokeWidth="4.5" fill="none" strokeLinecap="round" />
						<Leaf x={99} y={98} turn={-14} size={1.15} /><Leaf x={99} y={92} turn={-160} size={1.15} fill="#62c283" />
						<Leaf x={99} y={78} turn={-24} size={1.05} fill="#62c283" /><Leaf x={99} y={73} turn={-150} size={1.05} />
						<Leaf x={101} y={60} turn={-48} size={.95} /><Leaf x={101} y={60} turn={-122} size={.95} fill="#62c283" /></>
						: kind === "sunflower" ? <Sunflower open={stage === 4 ? 1 : progress * .6} /> : <Trunk />}
			{spots.map(([x, y]) => <g key={`${x}-${y}`}><Spot x={x} y={y} ripe={stage === 4} /></g>)}
		</>
	);
}

// Grass tufts along the ground: where each one stands and how tall it is.
const GRASS = Array.from({ length: 60 }, (_, i) => [-590 + i * 20 + (i * 7) % 11, [1, .75, 1.2, .9][i % 4]]);

// A small window scene: day, warm evening or night, coloured by the theme in the stylesheet.
// The view box holds the whole plant; the scenery runs past it to fill wide and tall frames.
export default function TreePicture({ tree, watered = 0, align = "xMidYMax" }) {
	const { stage, growth, stageStart, nextAt } = tree;
	const kind = TREE_KINDS.includes(tree.kind) ? tree.kind : "peach";
	const progress = nextAt === null ? 1 : (growth - stageStart) / (nextAt - stageStart);
	const [from, to] = SIZES[kind][stage];
	const size = from + (to - from) * progress;
	return (
		<svg viewBox="42 2 116 158" preserveAspectRatio={`${align} meet`} aria-hidden="true" className={styles.picture}>
			<rect x="-600" y="-140" width="1200" height="300" className={styles.sky} />
			<g className={styles.stars}>{[[58, 16], [82, 40], [116, 12], [48, 58], [152, 52], [-20, 20], [220, 18]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" />)}</g>
			<circle cx="142" cy="22" r="12" className={styles.sun} />
			{/* Covers part of the sun to make a crescent moon at night. */}
			<circle cx="136" cy="18" r="10" className={styles.moonShade} />
			{[[62, 24], [-8, 48], [212, 40]].map(([x, y]) => <g key={x} className={styles.cloud}><ellipse cx={x} cy={y} rx="14" ry="6" /><ellipse cx={x + 7} cy={y - 5} rx="9" ry="6" /></g>)}
			<path d="M-600 112H-200Q-130 88 -60 110T60 108T200 104T400 108V160H-600Z" className={styles.hill} />
			<rect x="-600" y="142" width="1200" height="18" className={styles.ground} />
			<rect x="-600" y="142" width="1200" height="3" className={styles.groundTop} />
			<g className={styles.grass}>{GRASS.map(([x, height]) => <path key={x} d={`M${x - 5} 145q0 ${-6 * height} -3 ${-9 * height}q5 ${3 * height} 5 ${6 * height}q0 ${-8 * height} 2 ${-12 * height}q3 ${6 * height} 2 ${11 * height}q1 ${-5 * height} 6 ${-8 * height}q-3 ${5 * height} -2 ${12 * height}z`} />)}</g>
			<g key={`${kind}-${stage}`} className={styles.size} style={{ transform: `translate(100px, 114px) scale(${size}) translate(-100px, -114px)` }}>
				<g key={watered} className={watered && growth > stageStart ? styles.nudge : styles.plant}>
					<Plant kind={kind} stage={stage} progress={progress} />
				</g>
			</g>
			<path d="M72 114H128L121 148Q120 151 117 151H83Q80 151 79 148Z" fill="#d9783f" />
			<path d="M121 114H128L121 148Q120 151 117 151H110Z" fill="#b95f2c" opacity=".6" />
			<rect x="68" y="108" width="64" height="11" rx="4" fill="#e58b52" />
			<path d="M76 109Q100 103 124 109Z" fill="#5d3b22" />
		</svg>
	);
}
