<?php

namespace App\Modules\Operations\Tickets\Observers;

use App\Modules\Operations\Tickets\Models\Ticket;
use Illuminate\Support\Str;

class TicketObserver
{
    public function creating(Ticket $ticket): void
    {
        if (empty($ticket->hash)) {
            $ticket->hash = Str::random(16);
        }
        if (empty($ticket->ticket_number)) {
            $ticket->ticket_number = 'TKT-' . strtoupper(Str::random(6));
        }
        if (empty($ticket->added_by) && auth()->check()) {
            $ticket->added_by = auth()->id();
        }
    }

    public function updating(Ticket $ticket): void
    {
        if (auth()->check()) {
            $ticket->last_updated_by = auth()->id();
        }
    }
}
