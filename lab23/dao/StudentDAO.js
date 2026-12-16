const { ObjectId } = require('mongodb');
class StudentDAO {
  constructor(db) { this.col = db.collection('students'); }
  async create(d) {
    if (!d.name || !d.group_name) throw new Error('name and group_name required');
    const doc = { ...d, created_at: new Date() };
    const r = await this.col.insertOne(doc);
    return { _id: r.insertedId, ...doc };
  }
  async findById(id) { return this.col.findOne({ _id: new ObjectId(id) }); }
  async findAll({ limit = 10, offset = 0 } = {}) {
    const total = await this.col.countDocuments();
    const data = await this.col.find({}).skip(Number(offset)).limit(Number(limit)).toArray();
    return { data, pagination: { total, limit: Number(limit), offset: Number(offset) } };
  }
  async update(id, data) { await this.col.updateOne({ _id: new ObjectId(id) }, { $set: data }); return this.findById(id); }
  async delete(id) { const r = await this.col.deleteOne({ _id: new ObjectId(id) }); return r.deletedCount > 0; }
  async search(q) { return this.col.find({ $text: { $search: q } }, { projection: { score: { $meta: 'textScore' }, name: 1, group_name: 1, grade: 1 } }).sort({ score: { $meta: 'textScore' } }).toArray(); }
  async getStats() {
    const [[ov], byGroup] = await Promise.all([
      this.col.aggregate([{ $group: { _id: null, total: { $sum: 1 }, averageGrade: { $avg: '$grade' } } }]).toArray(),
      this.col.aggregate([{ $group: { _id: '$group_name', count: { $sum: 1 } } }]).toArray()
    ]);
    return { total: ov?.total || 0, averageGrade: ov ? Number(ov.averageGrade.toFixed(2)) : 0, byGroup: Object.fromEntries(byGroup.map(g => [g._id, g.count])) };
  }
}
module.exports = StudentDAO;