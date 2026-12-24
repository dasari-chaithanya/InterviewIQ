import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { degreeService } from '../../src/modules/degrees/degree.service';
import { DegreeStatus } from '@prisma/client';

describe('Degree System Integration Test Suite', () => {
  const testUsers: Array<{ id: string; email: string }> = [];

  beforeAll(async () => {
    // Seed initial degrees
    await degreeService.seedInitialDegrees();

    // Create 5 test users for promotion testing
    for (let i = 1; i <= 6; i++) {
      const email = `degree_test_user_${i}_${Date.now()}@example.com`;
      const user = await prisma.user.create({
        data: {
          email,
          firstName: `User${i}`,
          lastName: 'Tester',
          passwordHash: 'dummyhash',
        },
      });
      testUsers.push({ id: user.id, email });
    }
  });

  afterAll(async () => {
    // Clean up test users and custom degrees
    for (const u of testUsers) {
      await prisma.degreeUsage.deleteMany({ where: { userId: u.id } });
      await prisma.user.deleteMany({ where: { id: u.id } });
    }
    await prisma.degree.deleteMany({ where: { isCustom: true } });
    await prisma.$disconnect();
  });

  describe('1. Degree Listing & Search API', () => {
    it('GET /api/v1/degrees should return active degrees list', async () => {
      const res = await request(app).get('/api/v1/degrees');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(Array.isArray(res.body.data.degrees)).toBe(true);
      expect(res.body.data.degrees).toContain('Computer Science');
      expect(res.body.data.degrees).toContain('Information Technology');
    });

    it('GET /api/v1/degrees?search=computer should filter degrees case-insensitively', async () => {
      const res = await request(app).get('/api/v1/degrees?search=compUTER');
      expect(res.status).toBe(200);
      expect(res.body.data.degrees.length).toBeGreaterThan(0);
      expect(res.body.data.degrees.every((d: string) => d.toLowerCase().includes('computer'))).toBe(true);
    });
  });

  describe('2. Custom Degree Candidate & Deduplication', () => {
    it('should match existing standard degree with different whitespace/casing without creating duplicate', async () => {
      const beforeCount = await prisma.degree.count();
      const canonical = await degreeService.recordDegreeSelection(testUsers[0].id, '   computer   SCIENCE   ');
      const afterCount = await prisma.degree.count();

      expect(canonical).toBe('Computer Science');
      expect(afterCount).toBe(beforeCount); // No new row created
    });

    it('should create CANDIDATE degree for new custom degree', async () => {
      const uniqueSuffix = Date.now().toString().slice(-4);
      const customName = `Quantum Computing ${uniqueSuffix}`;
      const canonical = await degreeService.recordDegreeSelection(testUsers[0].id, customName);

      const created = await prisma.degree.findUnique({
        where: { normalizedName: customName.toLowerCase() },
      });

      expect(created).toBeDefined();
      expect(created?.isCustom).toBe(true);
      expect(created?.status).toBe(DegreeStatus.CANDIDATE);
    });
  });

  describe('3. Unique-User Counting & Anti-Abuse (Repeated submissions)', () => {
    it('should not increase usage count when the same user submits the same degree multiple times', async () => {
      const uniqueSuffix = (Date.now() + 1).toString().slice(-4);
      const degreeName = `Robotics Specialization ${uniqueSuffix}`;

      // User 1 submits 3 times
      await degreeService.recordDegreeSelection(testUsers[0].id, degreeName);
      await degreeService.recordDegreeSelection(testUsers[0].id, degreeName);
      await degreeService.recordDegreeSelection(testUsers[0].id, `  ${degreeName}  `);

      const degree = await prisma.degree.findUnique({
        where: { normalizedName: degreeName.toLowerCase() },
        include: { usages: true },
      });

      expect(degree?.usages.length).toBe(1);
      expect(degree?.status).toBe(DegreeStatus.CANDIDATE);
    });
  });

  describe('4. Automatic Promotion Threshold', () => {
    it('should automatically promote candidate to ACTIVE when threshold (5 unique users) is reached', async () => {
      const uniqueSuffix = (Date.now() + 2).toString().slice(-4);
      const degreeName = `Autonomous Systems Engineering ${uniqueSuffix}`;

      // Users 1 through 4 submit
      for (let i = 0; i < 4; i++) {
        await degreeService.recordDegreeSelection(testUsers[i].id, degreeName);
        const current = await prisma.degree.findUnique({
          where: { normalizedName: degreeName.toLowerCase() },
        });
        expect(current?.status).toBe(DegreeStatus.CANDIDATE);
      }

      // 5th unique user submits -> should trigger automatic promotion
      await degreeService.recordDegreeSelection(testUsers[4].id, degreeName);

      const promoted = await prisma.degree.findUnique({
        where: { normalizedName: degreeName.toLowerCase() },
      });

      expect(promoted?.status).toBe(DegreeStatus.ACTIVE);

      // Verify promoted degree appears in public GET /api/v1/degrees
      const listRes = await request(app).get('/api/v1/degrees');
      expect(listRes.body.data.degrees).toContain(promoted?.name);
    });
  });
});
