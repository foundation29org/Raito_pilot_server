// Prueba los permisos sin base de datos: los modelos y el cifrado se sustituyen.
const path = require('path')

const users = {
	u1: { role: 'User', group: 'None' },
	byId: { role: 'Admin', group: 'g1' },
	byName: { role: 'Admin', group: 'Group one' },
	noGroup: { role: 'Admin', group: 'None' },
	clinical: { role: 'Clinical', group: 'g1' },
	researcher: { role: 'Researcher', group: 'Group one' },
	clinicalNoGroup: { role: 'Clinical', group: 'None' },
	superAdmin: { role: 'SuperAdmin', group: 'None' }
}
const patients = { p1: { createdBy: 'u1', group: 'g1' }, p2: { createdBy: 'u2', group: 'g2' }, p3: { createdBy: 'u2', group: null } }
const groups = { g1: { name: 'Group one' }, g2: { name: 'Group two' } }
const query = (value) => ({ select: () => ({ lean: async () => value || null }) })

describe('ownership middleware', () => {
	const root = path.join(__dirname, '..')
	const saved = new Map()
	let owner

	beforeAll(() => {
		const stub = (file, exports) => {
			const full = path.join(root, file)
			saved.set(full, require.cache[full])
			require.cache[full] = { id: full, filename: full, loaded: true, exports }
		}
		for (const name of ['weight', 'height', 'seizures', 'feel', 'appointments', 'medication', 'phenotype', 'phenotype-history', 'inmunodeficiencies']) stub(`models/${name}.js`, {})
		stub('models/document.js', { findById: () => query({ createdBy: 'p1' }) })
		stub('models/user.js', { findById: (id) => query(users[id]) })
		stub('models/group.js', { findById: (id) => query(groups[id]) })
		stub('models/patient.js', {
			findById: (id) => query(patients[id]),
			exists: async ({ _id, createdBy }) => !!patients[_id] && patients[_id].createdBy === createdBy
		})
		stub('services/crypt.js', { decrypt: (value) => value })
		const file = path.join(root, 'middlewares/patientOwner.js')
		saved.set(file, require.cache[file])
		delete require.cache[file]
		owner = require(file)
	})
	afterAll(() => {
		for (const [file, entry] of saved) { if (entry) require.cache[file] = entry; else delete require.cache[file] }
	})

	const run = (middleware, req) => new Promise((resolve) => {
		const res = { status (code) { return { send: () => resolve(code) } } }
		middleware(req, res, () => resolve('next'))
	})

	it('lets an admin reach only their own group', async () => {
		const group = (user, groupId) => run(owner.ownsGroup, { user, params: { groupId } })
		expect(await group('byId', 'g1')).toBe('next')
		expect(await group('byName', 'g1')).toBe('next')
		expect(await group('byId', 'g2')).toBe(403)
		expect(await group('byName', 'g2')).toBe(403)
		expect(await group('noGroup', 'g1')).toBe(403)
		expect(await group('noGroup', 'None')).toBe(403)
		expect(await group('u1', 'g1')).toBe(403)
		expect(await group('missing', 'g1')).toBe(403)
	})

	it('lets a user reach their patients and an admin those of the group', async () => {
		const patient = (user, patientId) => run(owner.ownsPatient, { user, params: { patientId } })
		expect(await patient('u1', 'p1')).toBe('next')
		expect(await patient('u1', 'p2')).toBe(403)
		expect(await patient('byId', 'p1')).toBe('next')
		expect(await patient('byId', 'p2')).toBe(403)
		expect(await patient('byId', 'p3')).toBe(403)
	})

	it('lets clinicians and researchers reach only the patients of their group', async () => {
		const patient = (user, patientId) => run(owner.ownsPatient, { user, params: { patientId } })
		for (const user of ['clinical', 'researcher']) {
			expect(await patient(user, 'p1')).toBe('next')
			expect(await patient(user, 'p2')).toBe(403)
			expect(await patient(user, 'p3')).toBe(403)
		}
		expect(await patient('clinicalNoGroup', 'p1')).toBe(403)
		expect(await patient('superAdmin', 'p2')).toBe('next')
	})

	it('lets each account reach only itself', async () => {
		const account = (user, userId) => run(owner.ownsUser, { user, params: { userId } })
		expect(await account('u1', 'u1')).toBe('next')
		expect(await account('byId', 'byId')).toBe('next')
		expect(await account('u1', 'byId')).toBe(403)
		expect(await account('byId', 'u1')).toBe(403)
	})

	it('does not let an update move a record to another patient', async () => {
		const req = { user: 'u1', params: { documentId: 'd1' }, body: { createdBy: 'p2', name: 'x' } }
		expect(await run(owner.ownsDocument, req)).toBe('next')
		expect(req.body).toEqual({ name: 'x' })
	})
})
