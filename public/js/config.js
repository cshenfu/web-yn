const ynTestApi = 'https://yn.test.wh-ge.com';
const ynProdApi = 'https://yn.prod.wh-ge.com';

const $config_api = {
    development: {
        publicServiceUrl: ynTestApi,
    },
    test: {
        publicServiceUrl: ynTestApi,
    },
    production: {
        publicServiceUrl: ynProdApi,
    },
};
const $config_oss = {
    development: {
        bucketname: 'whln-test-private',
        region: 'oss-cn-beijing',
        publicBucketname: 'whln-public',
    },
    test: {
        bucketname: 'whln-test-private',
        region: 'oss-cn-beijing',
        publicBucketname: 'whln-public',
    },
    production: {
        bucketname: 'whln-prod-private',
        region: 'oss-cn-beijing',
        publicBucketname: 'whln-prod-public',
    },
}

const $config_tdKey = '429657aadca28e2e467243852a0b388d';