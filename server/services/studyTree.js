const mongoose = require("mongoose");
const StudyTree = require("../models/studyTreeModel");
const AppError = require("../utils/appError");
const { fenceActiveAccountWrite } = require("../utils/accountLifecycle");

const transactionOptions = {
	readPreference: "primary",
	readConcern: { level: "snapshot" },
	writeConcern: { w: "majority" },
};
// Growth needed for each stage: seed, sprout, small plant, big tree, in bloom.
const STAGE_GROWTH = [0, 3, 10, 25, 50];
const FULL_GROWTH = STAGE_GROWTH.at(-1);
const { TREE_KINDS } = StudyTree;

function describeTree(tree) {
	const water = tree?.water ?? 0;
	const growth = tree?.growth ?? 0;
	const stage = STAGE_GROWTH.findLastIndex(needed => growth >= needed);
	return {
		water, growth, stage, stageStart: STAGE_GROWTH[stage], nextAt: STAGE_GROWTH[stage + 1] ?? null, goal: FULL_GROWTH,
		kind: tree?.kind ?? TREE_KINDS[0], finished: tree?.garden?.length ?? 0,
	};
}

const unpaidQuests = (tree, day, questIds) => {
	// A late request from yesterday must not reopen a day that is already closed.
	if (tree?.day > day) return [];
	const paid = tree?.day === day ? tree.paidQuests : [];
	return questIds.filter(id => !paid.includes(id));
};

// One drop per id, once a day: each finished quest, and "all" for the whole set. It runs after learning was saved, so it never throws.
async function grantQuestWater(userId, { day, questIds }) {
	try {
		if (!questIds.length || !unpaidQuests(await StudyTree.findOne({ user: userId }).lean(), day, questIds).length) return;
		await StudyTree.init();
		await mongoose.connection.transaction(async session => {
			// The fence also makes two requests from the same learner take turns.
			await fenceActiveAccountWrite(userId, session);
			const tree = await StudyTree.findOne({ user: userId }).session(session).lean();
			const unpaid = unpaidQuests(tree, day, questIds);
			if (!unpaid.length) return;
			const paidQuests = [...(tree?.day === day ? tree.paidQuests : []), ...unpaid];
			await StudyTree.updateOne({ user: userId }, {
				$inc: { water: unpaid.length }, $set: { day, paidQuests },
			}, { upsert: true, session });
		}, transactionOptions);
	} catch (error) {
		console.error("Tree water failed:", error.message);
	}
}

async function getTree(userId) {
	return describeTree(await StudyTree.findOne({ user: userId }).lean());
}

async function getGarden(userId) {
	const tree = await StudyTree.findOne({ user: userId }).lean();
	return { tree: describeTree(tree), garden: [...(tree?.garden ?? [])].reverse() };
}

// What other learners may see: the plant and how many were grown, never the water or dates.
async function getPublicTree(userId) {
	const tree = await StudyTree.findOne({ user: userId }).lean();
	const { kind, stage, growth, stageStart, nextAt, finished } = describeTree(tree);
	return { tree: { kind, stage, growth, stageStart, nextAt }, treesGrown: finished };
}

// A full-grown tree takes no more water, so spare drops wait for the next one.
async function waterTree(userId) {
	const tree = await mongoose.connection.transaction(async session => {
		await fenceActiveAccountWrite(userId, session);
		return StudyTree.findOneAndUpdate(
			{ user: userId, water: { $gte: 1 }, growth: { $lt: FULL_GROWTH } },
			{ $inc: { water: -1, growth: 1 } },
			{ returnDocument: "after", session },
		).lean();
	}, transactionOptions);
	if (!tree) throw new AppError("No water left or the tree is full-grown", 409);
	return describeTree(tree);
}

// Moves the full-grown tree to the garden and starts a new one from seed. Water stays.
async function plantTree(userId, kind, now = new Date()) {
	if (!TREE_KINDS.includes(kind)) throw new AppError("Invalid tree kind", 400);
	const tree = await mongoose.connection.transaction(async session => {
		await fenceActiveAccountWrite(userId, session);
		const grown = await StudyTree.findOne({ user: userId, growth: { $gte: FULL_GROWTH } }).session(session).lean();
		if (!grown) return null;
		return StudyTree.findOneAndUpdate({ user: userId }, {
			$set: { kind, growth: 0 },
			$push: { garden: { kind: grown.kind ?? TREE_KINDS[0], finishedAt: now } },
		}, { returnDocument: "after", session }).lean();
	}, transactionOptions);
	if (!tree) throw new AppError("The tree is not full-grown yet", 409);
	return describeTree(tree);
}

module.exports = { getPublicTree, getGarden, plantTree, describeTree, grantQuestWater, getTree, waterTree, STAGE_GROWTH };
