import { waitForEmail } from './emailTabs.ts'
import { isRecord, requestJson } from '../shared/api/request.ts'

export async function sendVerification() {
    try {
        const { response } = await requestJson('/auth/email/resend', { method: 'POST', body: '{}' })
        if (response.status === 202) waitForEmail('verify-email')
        if (response.status === 202) return 'Письмо отправлено. Проверьте почту и папку «Спам».'
        if (response.status === 429) return 'Повторите попытку через минуту. Действует лимит 10 писем в час.'
        if (response.status === 409) return 'Обновите профиль, чтобы проверить статус почты.'
    } catch {
        return 'Проверьте соединение и повторите отправку.'
    }
    return 'Не удалось отправить письмо. Повторите попытку позже.'
}

export async function verifiedEmail() {
    const { response, body } = await requestJson('/auth/email/status')
    if (response.ok && isRecord(body) && typeof body.email_verified === 'boolean') return body.email_verified
}
