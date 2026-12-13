const Equipment = require('../models/Equipment');
const Issue = require('../models/Issue');

const dashboardListSize = 5;

async function getDashboardAnalytics(req, res) {
  const [totalEquipment, statusCounts, topEquipment, recentIssues] = await Promise.all([
    Equipment.countDocuments(),
    Issue.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Issue.aggregate([
      { $match: { equipment: { $type: 'objectId' } } },
      { $group: { _id: '$equipment', issueCount: { $sum: 1 } } },
      { $lookup: { from: Equipment.collection.name, localField: '_id', foreignField: '_id', as: 'equipment' } },
      // Drop missing equipment before ranking the top five.
      { $unwind: '$equipment' },
      { $sort: { issueCount: -1, _id: 1 } },
      { $limit: dashboardListSize },
      { $project: { issueCount: 1, equipmentId: '$equipment.equipmentId', name: '$equipment.name' } },
    ]),
    Issue.find()
      .select('ticketId equipment category status createdAt')
      .sort({ createdAt: -1, _id: -1 })
      .limit(dashboardListSize)
      .populate('equipment', 'equipmentId name')
      .lean(),
  ]);

  const counts = new Map(statusCounts.map(({ _id, count }) => [_id, count]));
  const totalIssues = statusCounts.reduce((total, row) => total + row.count, 0);
  const pendingIssues = counts.get('Pending') ?? 0;
  const inProgressIssues = counts.get('In Progress') ?? 0;
  const resolvedIssues = counts.get('Resolved') ?? 0;
  const otherIssues = totalIssues - pendingIssues - inProgressIssues - resolvedIssues;

  return res.json({
    success: true,
    analytics: {
      totalEquipment,
      totalIssues,
      pendingIssues,
      inProgressIssues,
      resolvedIssues,
      otherIssues,
      topEquipment,
      recentIssues: recentIssues.map((issue) => ({
        ...issue,
        equipment: issue.equipment ?? null,
        status: typeof issue.status === 'string' && issue.status.trim() ? issue.status : null,
        createdAt: issue.createdAt ?? null,
      })),
    },
  });
}

module.exports = { getDashboardAnalytics };
