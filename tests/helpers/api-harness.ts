import request from 'supertest';
import { createContainer } from '../../src/container';
import type { ApplicationContainer } from '../../src/container';
import type { DatabaseHealthChecker } from '../../src/routes/health';
import type { SafeUser } from '../../src/types/user';
import { createInMemoryRepositories } from './in-memory-repositories';

const adminCredentials = {
  name: 'Test Administrator',
  email: 'admin@example.com',
  password: 'integration-admin-password',
};

export interface ApiHarness {
  container: ApplicationContainer;
  admin: SafeUser;
  adminToken: string;
}

export async function createApiHarness(
  healthChecker: DatabaseHealthChecker = async () => ({
    postgres: 'up',
    mongo: 'up',
  }),
): Promise<ApiHarness> {
  const container = createContainer(createInMemoryRepositories(), {
    jwtSecret: 'integration-test-secret',
    jwtExpiresIn: '1h',
    bcryptSaltRounds: 4,
    borrowDays: 14,
    corsOrigin: '*',
    healthChecker,
  });
  const admin = await container.userService.createAdmin(adminCredentials);
  const login = await request(container.app)
    .post('/api/auth/login')
    .send({
      email: adminCredentials.email,
      password: adminCredentials.password,
    });

  if (login.status !== 200) {
    throw new Error(
      `Failed to authenticate the in-memory admin fixture (${login.status}): ${JSON.stringify(login.body)}`,
    );
  }

  const payload = login.body as { data: { token: string } };
  return {
    container,
    admin,
    adminToken: payload.data.token,
  };
}

export interface RegularUserFixture {
  user: SafeUser;
  token: string;
  email: string;
  password: string;
}

let fixtureCounter = 0;

export async function createRegularUser(
  container: ApplicationContainer,
  name = 'Integration User',
): Promise<RegularUserFixture> {
  fixtureCounter += 1;
  const email = `user-${fixtureCounter}@example.com`;
  const password = 'integration-user-password';
  const registration = await request(container.app)
    .post('/api/auth/register')
    .send({ name, email, password });

  if (registration.status !== 201) {
    throw new Error('Failed to register the in-memory user fixture');
  }

  const login = await request(container.app)
    .post('/api/auth/login')
    .send({ email, password });

  if (login.status !== 200) {
    throw new Error('Failed to authenticate the in-memory user fixture');
  }

  const registerPayload = registration.body as { data: SafeUser };
  const loginPayload = login.body as { data: { token: string } };
  return {
    user: registerPayload.data,
    token: loginPayload.data.token,
    email,
    password,
  };
}
