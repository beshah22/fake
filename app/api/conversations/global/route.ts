import { NextRequest, NextResponse } from 'next/server'
import { withAuth } from '@/lib/auth'
import { prisma, addUserToGlobalChat } from '@/lib/prisma'

export const GET = withAuth(async (request: NextRequest, user: any) => {
  try {
    // Find or create global conversation
    let conversation = await prisma.conversation.findFirst({
      where: { isGlobal: true, type: 'GLOBAL' },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                avatar: true,
                isOnline: true,
                lastSeen: true
              }
            }
          }
        },
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: {
            sender: { select: { id: true, name: true, avatar: true } }
          }
        }
      }
    })

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: { name: 'Global Chat', type: 'GLOBAL', isGlobal: true },
        include: { participants: true, messages: true }
      })
    }

    // Ensure current user is a participant
    await addUserToGlobalChat(user.id)

    const lastMessage = conversation.messages[0]

    const responseData = {
      id: conversation.id,
      name: conversation.name ?? 'Global Chat',
      type: conversation.type,
      isGlobal: conversation.isGlobal,
      participants: conversation.participants.map(p => ({
        id: p.user.id,
        name: p.user.name,
        email: p.user.email,
        avatar: p.user.avatar,
        isOnline: p.user.isOnline,
        lastSeen: p.user.lastSeen,
        role: p.role
      })),
      lastMessage: lastMessage
        ? {
            id: lastMessage.id,
            content: lastMessage.content,
            type: lastMessage.type,
            senderId: lastMessage.senderId,
            senderName: lastMessage.sender.name,
            conversationId: lastMessage.conversationId,
            timestamp: lastMessage.createdAt,
            createdAt: lastMessage.createdAt,
            status: 'delivered',
            isOwn: lastMessage.senderId === user.id
          }
        : null,
      lastMessageAt: conversation.lastMessageAt,
      createdAt: conversation.createdAt
    }

    return NextResponse.json({ success: true, conversation: responseData }, { status: 200 })
  } catch (error) {
    console.error('Error fetching global conversation:', error)
    return NextResponse.json({ success: false, error: 'Failed to load global chat' }, { status: 500 })
  }
})