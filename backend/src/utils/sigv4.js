const crypto = require('crypto');
const { SignatureV4 } = require('@smithy/signature-v4');
const { HttpRequest } = require('@smithy/protocol-http');
const { defaultProvider } = require('@aws-sdk/credential-provider-node');
const { getConfig } = require('../config/env');

class NodeSha256 {
  constructor(secret) {
    this.hash = secret
      ? crypto.createHmac('sha256', secret)
      : crypto.createHash('sha256');
  }
  update(data) {
    this.hash.update(data);
  }
  async digest() {
    return Uint8Array.from(this.hash.digest());
  }
}

async function invokeSignedApiGateway({ path, method = 'POST', body = {} }) {
  const { aws } = getConfig();
  if (!aws.reportApiEndpoint) {
    throw new Error('REPORT_API_ENDPOINT is not configured');
  }

  const fullUrl = new URL(`${aws.reportApiEndpoint}${path.startsWith('/') ? path : `/${path}`}`);
  const bodyString = JSON.stringify(body);

  const request = new HttpRequest({
    method,
    protocol: fullUrl.protocol,
    hostname: fullUrl.hostname,
    path: fullUrl.pathname + fullUrl.search,
    headers: {
      host: fullUrl.hostname,
      'content-type': 'application/json',
    },
    body: bodyString,
  });

  const signer = new SignatureV4({
    credentials: defaultProvider(),
    region: aws.region,
    service: 'execute-api',
    sha256: NodeSha256,
  });

  const signed = await signer.sign(request);
  const res = await fetch(fullUrl.toString(), {
    method: signed.method,
    headers: signed.headers,
    body: signed.body,
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    throw new Error(`Report API Gateway returned ${res.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

module.exports = { invokeSignedApiGateway };
