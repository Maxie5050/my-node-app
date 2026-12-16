const { ObjectId } = require('mongodb');

class User {
  static col(db) { return db.collection('users'); }

  static async findAll(db, { page = 1, limit = 10, group_name, course, age_min, age_max, sort = 'created_at', search } = {}) {
    const filter = { deleted_at: { $exists: false } };
    if (group_name) filter.group_name = group_name;
    if (course) filter.course = Number(course);
    if (age_min || age_max) {
      filter.age = {};
      if (age_min) filter.age.$gte = Number(age_min);
      if (age_max) filter.age.$lte = Number(age_max);
    }
    if (search) filter.$text = { $search: search };

    const dir = sort.startsWith('-') ? -1 : 1;
    const field = sort.replace(/^-/, '');
    const allowed = ['name', 'age', 'course', 'created_at'];
    const sortObj = { [allowed.includes(field) ? field : 'created_at']: dir };

    const p = Math.max(1, Number(page));
    const l = Math.min(100, Math.max(1, Number(limit)));
    const total = await this.col(db).countDocuments(filter);
    const data = await this.col(db).find(filter, { projection: { password: 0 } }).sort(sortObj).skip((p - 1) * l).limit(l).toArray();
    return { data, pagination: { total, page: p, limit: l, pages: Math.ceil(total / l) } };
  }

  static async findById(db, id) {
    if (!ObjectId.isValid(id)) return null;
    return this.col(db).findOne({ _id: new ObjectId(id), deleted_at: { $exists: false } }, { projection: { password: 0 } });
  }

  static async findByEmail(db, email) {
    return this.col(db).findOne({ email, deleted_at: { $exists: false } });
  }

  static async create(db, data) {
    console.log('[MODEL] insertOne');
    const doc = { ...data, role: data.role || 'user', created_at: new Date() };
    const r = await this.col(db).insertOne(doc);
    const { password, ...safe } = doc;
    return { _id: r.insertedId, ...safe };
  }

  static async update(db, id, data) {
    if (!ObjectId.isValid(id)) return null;
    await this.col(db).updateOne({ _id: new ObjectId(id) }, { $set: data });
    return this.findById(db, id);
  }

  static async delete(db, id) {
    if (!ObjectId.isValid(id)) return false;
    const r = await this.col(db).updateOne({ _id: new ObjectId(id) }, { $set: { deleted_at: new Date() } });
    return r.modifiedCount > 0;
  }

  static async getStats(db) {
    const match = { $match: { deleted_at: { $exists: false } } };
    const [[ov], byGroup, byCourse] = await Promise.all([
      this.col(db).aggregate([match, { $group: { _id: null, total: { $sum: 1 }, averageAge: { $avg: '$age' } } }]).toArray(),
      this.col(db).aggregate([match, { $group: { _id: '$group_name', cnt: { $sum: 1 } } }]).toArray(),
      this.col(db).aggregate([match, { $group: { _id: '$course', cnt: { $sum: 1 } } }]).toArray()
    ]);
    return {
      total: ov?.total || 0,
      averageAge: ov?.averageAge ? Number(ov.averageAge.toFixed(1)) : 0,
      byGroup: Object.fromEntries(byGroup.map(g => [g._id || 'unknown', g.cnt])),
      byCourse: Object.fromEntries(byCourse.map(c => [String(c._id || 1), c.cnt]))
    };
  }
}
module.exports = User;