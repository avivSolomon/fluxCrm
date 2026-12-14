const request = require('supertest');
const app = require('../../src/app');
const { loginAsAdmin } = require('../helpers');

// The invoice form offers fixed tax rates (18% VAT, 0% exempt), so the API
// must accept them and compute the totals on a fresh database with no
// tax records at all.
describe('Invoice API (create with a tax rate)', () => {
  let token;
  let clientId;

  beforeEach(async () => {
    token = await loginAsAdmin(app);
    const client = await request(app)
      .post('/api/client/create')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Acme Corp', country: 'IL', email: 'acme@example.com' });
    clientId = client.body.result._id;
  });

  const createInvoice = (taxRate) =>
    request(app)
      .post('/api/invoice/create')
      .set('Authorization', `Bearer ${token}`)
      .send({
        client: clientId,
        number: 1,
        year: 2026,
        status: 'draft',
        notes: '',
        date: '2026-12-14',
        expiredDate: '2027-01-13',
        items: [{ itemName: 'Consulting', description: '', quantity: 3, price: 100, total: 300 }],
        taxRate,
      });

  test('adds 18% VAT to the total', async () => {
    const res = await createInvoice(18);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.result.subTotal).toBe(300);
    expect(res.body.result.taxTotal).toBe(54);
    expect(res.body.result.total).toBe(354);
  });

  test('accepts a tax-exempt (0%) invoice', async () => {
    const res = await createInvoice(0);

    expect(res.status).toBe(200);
    expect(res.body.result.taxTotal).toBe(0);
    expect(res.body.result.total).toBe(300);
  });
});
