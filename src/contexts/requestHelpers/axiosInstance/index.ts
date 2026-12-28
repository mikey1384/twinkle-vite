import { AxiosRequestConfig, AxiosResponse, Method } from 'axios';
import scheduler, { ExtendedAxiosRequestConfig } from './requestScheduler';
import {
  WEBSITE_AGENT_ACTION_HEADER,
  websiteAgentRequestHeaders,
  trackWebsiteAgentRequest,
  isWebsiteAgentActionActive
} from '~/helpers/websiteAgentAction';
import { noticePlanNeeded } from '~/helpers/familyPlanWayIn';
import { isOwnerTraceActive, traceOwnerRequest } from '~/helpers/ownerTrace';

export type {
  RequestMeta,
  RequestAttemptTiming,
  ChannelName,
  RequestPolicy
} from './requestScheduler';
export { RequestScheduler } from './requestScheduler';

function request<T = any, R = AxiosResponse<T>>(
  config: ExtendedAxiosRequestConfig<T>
): Promise<R> {
  if (isWebsiteAgentActionActive()) {
    config = {
      ...config,
      headers: {
        ...(config.headers as Record<string, string> | undefined),
        [WEBSITE_AGENT_ACTION_HEADER]: '1',
        ...(!['get', 'head', 'options'].includes(
          String(config.method || 'get').toLowerCase()
        )
          ? websiteAgentRequestHeaders()
          : {})
      }
    };
  }
  // Owner trace only: slow requests (a no-op check for everyone else).
  const sent = isOwnerTraceActive()
    ? traceOwnerRequest(config, (traced) => scheduler.request<T, R>(traced))
    : scheduler.request<T, R>(config);
  // something they pressed, not a page loading
  if (String(config.method || 'get').toLowerCase() !== 'get') {
    sent.catch((error: any) => noticePlanNeeded(error?.response?.data));
  }
  return trackWebsiteAgentRequest(sent);
}

function buildConfig<T = any>(
  method: Method,
  url: string,
  data?: any,
  config?: AxiosRequestConfig<T>
): ExtendedAxiosRequestConfig<T> {
  const finalConfig: ExtendedAxiosRequestConfig<T> = {
    ...(config || {}),
    method,
    url
  };
  if (typeof data !== 'undefined') {
    finalConfig.data = data;
  }
  return finalConfig;
}

const client = {
  request,
  get<T = any, R = AxiosResponse<T>>(
    url: string,
    config?: AxiosRequestConfig<T>
  ): Promise<R> {
    return request<T, R>(buildConfig('get', url, undefined, config));
  },
  delete<T = any, R = AxiosResponse<T>>(
    url: string,
    config?: AxiosRequestConfig<T>
  ): Promise<R> {
    return request<T, R>(buildConfig('delete', url, undefined, config));
  },
  head<T = any, R = AxiosResponse<T>>(
    url: string,
    config?: AxiosRequestConfig<T>
  ): Promise<R> {
    return request<T, R>(buildConfig('head', url, undefined, config));
  },
  options<T = any, R = AxiosResponse<T>>(
    url: string,
    config?: AxiosRequestConfig<T>
  ): Promise<R> {
    return request<T, R>(buildConfig('options', url, undefined, config));
  },
  post<T = any, R = AxiosResponse<T>>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig<T>
  ): Promise<R> {
    return request<T, R>(buildConfig('post', url, data, config));
  },
  put<T = any, R = AxiosResponse<T>>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig<T>
  ): Promise<R> {
    return request<T, R>(buildConfig('put', url, data, config));
  },
  patch<T = any, R = AxiosResponse<T>>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig<T>
  ): Promise<R> {
    return request<T, R>(buildConfig('patch', url, data, config));
  }
};

export default client;
