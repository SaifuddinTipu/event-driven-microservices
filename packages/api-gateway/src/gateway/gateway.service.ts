import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class GatewayService {
  constructor(private httpService: HttpService) {}

  async proxy(method: string, url: string, headers: Record<string, string>, body?: any) {
    try {
      const response = await firstValueFrom(
        this.httpService.request({ method, url, data: body, headers }),
      );
      return response.data;
    } catch (err) {
      if (err.response) {
        const { status, data } = err.response;
        throw Object.assign(new Error(data?.message || 'Upstream error'), { status, response: data });
      }
      throw err;
    }
  }
}
