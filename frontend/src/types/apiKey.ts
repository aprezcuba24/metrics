export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
}

export interface ApiKeyCreated extends ApiKey {
  secret: string;
}

export interface CreateApiKeyInput {
  name: string;
}
