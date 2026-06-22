const $config_api = {
    development: {
        publicServiceUrl: 'https://testapi.wh-ge.com/',
        publicServiceUrl3: 'http://172.16.13.209:10000/', // 晓勇本地
        publicServiceUrl2: 'https://testmapi.wh-ge.com/', // 高磊本地
        publicServiceUrl5:'https://testmreport.wh-ge.com/',
        publicServiceUrl6:'http://172.16.12.163:10099/',
        publicServiceUrl4: 'https://spatial.wh-ge.com/' //diff区域
    },
    test: {
        publicServiceUrl: 'https://testapi.wh-ge.com/',
        publicServiceUrl3: 'http://172.16.13.209:10000/',
        publicServiceUrl5:'https://testmreport.wh-ge.com/',
        publicServiceUrl6:'http://47.94.242.53:10099/',
        // publicServiceUrl2: 'http://172.16.12.91:10001/' // 高磊本地
        publicServiceUrl2: 'https://testmapi.wh-ge.com/', // 高磊本地
        publicServiceUrl4: 'https://spatial.wh-ge.com/' //diff区域
    },
    production: {
        // publicServiceUrl: 'https://api.wh-ge.com/',
        publicServiceUrl: 'https://testapi.wh-ge.com/',
        publicServiceUrl3: 'http://172.16.13.209:10000/',
        publicServiceUrl6:'http://47.94.242.53:10099/',
        publicServiceUrl5:'https://testmreport.wh-ge.com/',
        publicServiceUrl2: 'https://testmapi.wh-ge.com/',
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