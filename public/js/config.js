const $config_api = {
    development: {
        publicServiceUrl: 'https://i-testapi.wh-ge.com/',
        publicServiceUrl2: 'https://i-testmapi.wh-ge.com/', 
        publicServiceUrl4: 'https://spatial.wh-ge.com/' //diff区域
    },
    test: {
        publicServiceUrl: 'https://i-testapi.wh-ge.com/',
        publicServiceUrl2: 'https://i-testmapi.wh-ge.com/', // 高磊本地
        publicServiceUrl4: 'https://spatial.wh-ge.com/' //diff区域
    },
    production: {
        // publicServiceUrl: 'https://i-api.wh-ge.com/',
        publicServiceUrl: 'https://i-testapi.wh-ge.com/',
        publicServiceUrl2: 'https://i-testmapi.wh-ge.com/',
        publicServiceUrl4: 'https://spatial.wh-ge.com/' //diff区域
    }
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